-- ---------------------------------------------------------------------------
-- M-Pesa: STK push against Daraja
-- ---------------------------------------------------------------------------
--
-- WHERE THIS RUNS, AND WHY IT MATTERS
--
-- The Daraja consumer secret and passkey are credentials that can move money.
-- They must never reach the handset: anything in the app bundle is readable by
-- anyone who downloads the APK, and an `EXPO_PUBLIC_` variable is compiled
-- into it verbatim. So the call to Safaricom is made from inside the database,
-- by SECURITY DEFINER functions, with the credentials held in Vault.
--
-- The alternative would be an Edge Function, which is the more conventional
-- home for this. It is not used here because deploying one needs a Management
-- API token this project does not currently have, and because putting it in
-- the database keeps the payment and the transaction it settles in the same
-- transaction -- there is no window in which Safaricom has confirmed and the
-- sale has not moved.
--
-- HOW CONFIRMATION ARRIVES
--
-- By asking, not by being told. Daraja can POST a callback, but a callback
-- needs a public endpoint that can accept an arbitrary JSON body, and
-- PostgREST cannot offer one without also offering a way to mark a payment
-- settled from outside. So the app polls `mpesa_check_payment`, which asks
-- Daraja for the state of the checkout. Safaricom is the only source of truth
-- about whether money moved.
--
-- SANDBOX
--
-- `DARAJA_ENVIRONMENT = sandbox` talks to sandbox.safaricom.co.ke, where the
-- money is not real. That is the intended mode here. Nothing in this file
-- changes between sandbox and production except the host.
-- ---------------------------------------------------------------------------

-- The HTTP client lives in `extensions`, which PostgREST does not expose, so
-- no client can reach it directly.
create extension if not exists http with schema extensions;

-- ---------------------------------------------------------------------------
-- Configuration
-- ---------------------------------------------------------------------------
--
-- Non-secret settings in a table; the three secrets in Vault. Splitting them
-- means the shortcode and environment can be read and checked without any
-- code path that can also read the passkey.
-- ---------------------------------------------------------------------------

create table if not exists mpesa_config (
  id            boolean primary key default true check (id),
  environment   text not null default 'sandbox' check (environment in ('sandbox', 'production')),
  shortcode     text not null default '174379',
  -- Where Daraja is told to post its callback. Required by the API even when
  -- nothing listens there, which is the case here: we poll instead.
  callback_url  text not null default 'https://example.invalid/mpesa',
  account_ref   text not null default 'BuraLivestock',
  updated_at    timestamptz not null default now()
);

insert into mpesa_config (id) values (true) on conflict (id) do nothing;

alter table mpesa_config enable row level security;

-- Readable so a screen can say "sandbox" honestly. Holds no secret.
create policy "mpesa_config: readable by signed-in users"
  on mpesa_config for select
  to authenticated
  using (true);

-- No write policy: changed by an administrator through mpesa_configure().

/**
 * Store the Daraja credentials.
 *
 * Administrator only, and the three secrets go to Vault rather than to a
 * column, so a future SELECT on a table can never return them. Passing them as
 * arguments means they appear in this session only.
 */
create or replace function mpesa_configure(
  p_consumer_key    text,
  p_consumer_secret text,
  p_passkey         text,
  p_shortcode       text default null,
  p_environment     text default null,
  p_callback_url    text default null
)
returns void
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  existing uuid;
begin
  if not is_admin() then
    raise exception 'Only an administrator can configure payments' using errcode = '42501';
  end if;

  -- vault.create_secret refuses a duplicate name, so replace rather than add.
  for existing in
    select id from vault.secrets
     where name in ('daraja_consumer_key', 'daraja_consumer_secret', 'daraja_passkey')
  loop
    delete from vault.secrets where id = existing;
  end loop;

  perform vault.create_secret(p_consumer_key, 'daraja_consumer_key', 'Daraja consumer key');
  perform vault.create_secret(p_consumer_secret, 'daraja_consumer_secret', 'Daraja consumer secret');
  perform vault.create_secret(p_passkey, 'daraja_passkey', 'Daraja Lipa na M-Pesa passkey');

  update mpesa_config
     set shortcode = coalesce(p_shortcode, shortcode),
         environment = coalesce(p_environment, environment),
         callback_url = coalesce(p_callback_url, callback_url),
         updated_at = now()
   where id;
end;
$$;

/** Read one Daraja secret. Never granted to a client role. */
create or replace function mpesa_secret(p_name text)
returns text
language sql
security definer
set search_path = public, vault, pg_temp
as $$
  select decrypted_secret from vault.decrypted_secrets where name = p_name;
$$;

revoke all on function mpesa_secret(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- payments
-- ---------------------------------------------------------------------------

create table payments (
  id                  uuid primary key default gen_random_uuid(),
  transaction_id      uuid not null references transactions (id) on delete cascade,
  payer_id            uuid not null references profiles (id) on delete restrict,

  amount              numeric(12,2) not null check (amount > 0),
  method              payment_method not null default 'MPESA_STK',
  status              payment_status not null default 'INITIATED',

  -- 2547XXXXXXXX, as Daraja wants it.
  phone               text not null,

  merchant_request_id text,
  checkout_request_id text unique,
  mpesa_receipt       text,
  result_code         integer,
  result_desc         text,

  -- True when the payment was stamped by hand for a demonstration rather than
  -- by Safaricom. It exists so a record can never silently claim that money
  -- moved when nobody asked Daraja anything.
  simulated           boolean not null default false,

  requested_at        timestamptz not null default now(),
  completed_at        timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index payments_transaction_idx on payments (transaction_id, created_at desc);
create index payments_payer_idx on payments (payer_id, created_at desc);
create index payments_pending_idx on payments (status)
  where status in ('INITIATED', 'STK_PUSHED');

create trigger payments_updated_at
  before update on payments
  for each row execute function set_updated_at();

alter table payments enable row level security;

create policy "payments: parties read own"
  on payments for select
  to authenticated
  using (
    exists (
      select 1 from transactions t
       where t.id = payments.transaction_id
         and ((select auth.uid()) in (t.buyer_id, t.seller_id))
    )
  );

create policy "payments: admin reads all"
  on payments for select
  to authenticated
  using (is_admin());

-- No write policy. Payments are created and advanced by the functions below,
-- which are the only things that talk to Safaricom.

-- ---------------------------------------------------------------------------
-- Daraja plumbing
-- ---------------------------------------------------------------------------

/** sandbox.safaricom.co.ke or api.safaricom.co.ke. */
create or replace function mpesa_host()
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case when environment = 'production' then 'https://api.safaricom.co.ke'
              else 'https://sandbox.safaricom.co.ke' end
    from mpesa_config where id;
$$;

/**
 * An OAuth access token, cached until it expires.
 *
 * Daraja tokens last an hour and the endpoint is rate limited. Caching also
 * halves the number of round trips inside a statement timeout: an STK push
 * that has to fetch a token first is two sequential HTTPS calls, and the
 * `authenticated` role does not get long to make them.
 */
create table if not exists mpesa_token_cache (
  id         boolean primary key default true check (id),
  token      text not null,
  expires_at timestamptz not null
);

alter table mpesa_token_cache enable row level security;
-- No policy at all: only SECURITY DEFINER functions touch this.

create or replace function mpesa_access_token()
returns text
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  cached   text;
  key      text;
  secret   text;
  response extensions.http_response;
  body     jsonb;
begin
  select token into cached
    from mpesa_token_cache
   where id and expires_at > now() + interval '60 seconds';

  if cached is not null then
    return cached;
  end if;

  key := mpesa_secret('daraja_consumer_key');
  secret := mpesa_secret('daraja_consumer_secret');

  if key is null or secret is null or key = '' or secret = '' then
    raise exception 'M-Pesa is not configured yet. An administrator must add the Daraja credentials.'
      using errcode = '42501';
  end if;

  select * into response
    from extensions.http((
      'GET',
      mpesa_host() || '/oauth/v1/generate?grant_type=client_credentials',
      array[
        extensions.http_header('Authorization',
          'Basic ' || encode(convert_to(key || ':' || secret, 'utf8'), 'base64'))
      ],
      null,
      null
    )::extensions.http_request);

  if response.status <> 200 then
    raise exception 'M-Pesa rejected the credentials (HTTP %)', response.status
      using errcode = '42501';
  end if;

  body := response.content::jsonb;

  insert into mpesa_token_cache (id, token, expires_at)
  values (true, body ->> 'access_token',
          now() + ((body ->> 'expires_in')::integer || ' seconds')::interval)
  on conflict (id) do update
    set token = excluded.token, expires_at = excluded.expires_at;

  return body ->> 'access_token';
end;
$$;

/** base64(shortcode + passkey + timestamp), as the API defines it. */
create or replace function mpesa_password(p_timestamp text)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  shortcode text;
  passkey   text;
begin
  select c.shortcode into shortcode from mpesa_config c where c.id;
  passkey := mpesa_secret('daraja_passkey');

  if passkey is null or passkey = '' then
    raise exception 'M-Pesa is not configured yet. An administrator must add the Daraja credentials.'
      using errcode = '42501';
  end if;

  return encode(convert_to(shortcode || passkey || p_timestamp, 'utf8'), 'base64');
end;
$$;

/**
 * 07xx, +2547xx, 2547xx and 7xx all mean the same number.
 *
 * Daraja accepts exactly one of those spellings and rejects the rest without
 * explaining, so normalising here saves a support call per user.
 */
create or replace function mpesa_msisdn(p_phone text)
returns text
language plpgsql
immutable
as $$
declare
  digits text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
begin
  if digits like '254%' and length(digits) = 12 then
    return digits;
  elsif digits like '0%' and length(digits) = 10 then
    return '254' || substring(digits from 2);
  elsif length(digits) = 9 then
    return '254' || digits;
  end if;

  raise exception 'That does not look like a Kenyan mobile number' using errcode = '22023';
end;
$$;

-- ---------------------------------------------------------------------------
-- Settling a sale
-- ---------------------------------------------------------------------------

/**
 * Mark a transaction paid.
 *
 * Shared by the cash route (the seller says so) and the M-Pesa route
 * (Safaricom says so), because the consequences are identical and having two
 * copies is how they drift apart.
 */
create or replace function mark_transaction_paid(
  p_transaction_id uuid,
  p_actor          uuid,
  p_detail         jsonb default '{}'::jsonb
)
returns transactions
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  current transactions;
  target  animals;
begin
  update transactions
     set status = 'PAYMENT_CONFIRMED',
         payment_status = 'RELEASED',
         paid_at = now()
   where id = p_transaction_id
     and status = 'OFFER_ACCEPTED'
  returning * into current;

  if current.id is null then
    -- Already settled, or never accepted. Not an error for a poller.
    select * into current from transactions where id = p_transaction_id;
    return current;
  end if;

  select * into target from animals where id = current.animal_id;

  insert into traceability_events (animal_id, event_type, actor_id, location_id, detail)
  values (current.animal_id, 'PAYMENT_CONFIRMED', p_actor, target.location_id,
          p_detail || jsonb_build_object('amount', current.agreed_price));

  insert into notifications (profile_id, notification_type, category, title_key, body_key, params, deep_link)
  values (current.seller_id, 'PAYMENT_RECEIVED', 'TRADING',
          'notification.PAYMENT_RECEIVED.title', 'notification.PAYMENT_RECEIVED.body',
          jsonb_build_object('code', target.code, 'amount', current.agreed_price),
          '/animal/' || target.code);

  insert into notifications (profile_id, notification_type, category, title_key, body_key, params, deep_link)
  values (current.buyer_id, 'PAYMENT_CONFIRMED', 'TRADING',
          'notification.PAYMENT_CONFIRMED.title', 'notification.PAYMENT_CONFIRMED.body',
          jsonb_build_object('code', target.code, 'amount', current.agreed_price),
          '/animal/' || target.code);

  return current;
end;
$$;

revoke all on function mark_transaction_paid(uuid, uuid, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Asking for money
-- ---------------------------------------------------------------------------

/**
 * Send an STK push to the buyer's phone.
 *
 * The buyer's own act: they are the one whose phone is about to ring, and the
 * amount is taken from the agreed sale rather than from an argument, so nobody
 * can be prompted for a figure they did not agree to.
 */
create or replace function mpesa_request_payment(
  p_transaction_id uuid,
  p_phone          text
)
returns payments
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  caller    uuid := auth.uid();
  sale      transactions;
  target    animals;
  config    mpesa_config;
  stamp     text;
  msisdn    text;
  token     text;
  response  extensions.http_response;
  body      jsonb;
  created   payments;
begin
  if caller is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  select * into sale from transactions where id = p_transaction_id;
  if sale.id is null then
    raise exception 'No such sale' using errcode = 'P0002';
  end if;

  if sale.buyer_id <> caller then
    raise exception 'Only the buyer can pay for this animal' using errcode = '42501';
  end if;

  if sale.status <> 'OFFER_ACCEPTED' then
    raise exception 'This sale is not awaiting payment' using errcode = '42501';
  end if;

  msisdn := mpesa_msisdn(p_phone);
  select * into config from mpesa_config where id;
  select * into target from animals where id = sale.animal_id;

  stamp := to_char(now() at time zone 'Africa/Nairobi', 'YYYYMMDDHH24MISS');
  token := mpesa_access_token();

  select * into response
    from extensions.http((
      'POST',
      mpesa_host() || '/mpesa/stkpush/v1/processrequest',
      array[extensions.http_header('Authorization', 'Bearer ' || token)],
      'application/json',
      jsonb_build_object(
        'BusinessShortCode', config.shortcode,
        'Password', mpesa_password(stamp),
        'Timestamp', stamp,
        'TransactionType', 'CustomerPayBillOnline',
        -- Daraja rejects a decimal amount. Rounding up rather than down so the
        -- seller is never short by a shilling.
        'Amount', greatest(1, ceil(sale.agreed_price))::bigint,
        'PartyA', msisdn,
        'PartyB', config.shortcode,
        'PhoneNumber', msisdn,
        'CallBackURL', config.callback_url,
        'AccountReference', left(coalesce(target.code, config.account_ref), 12),
        'TransactionDesc', 'Bura Livestock ' || coalesce(target.code, '')
      )::text
    )::extensions.http_request);

  body := nullif(response.content, '')::jsonb;

  if response.status <> 200 or (body ->> 'ResponseCode') is distinct from '0' then
    raise exception 'M-Pesa refused the request: %',
      coalesce(body ->> 'errorMessage', body ->> 'ResponseDescription',
               'HTTP ' || response.status)
      using errcode = '42501';
  end if;

  insert into payments (
    transaction_id, payer_id, amount, phone, status,
    merchant_request_id, checkout_request_id
  )
  values (
    p_transaction_id, caller, sale.agreed_price, msisdn, 'STK_PUSHED',
    body ->> 'MerchantRequestID', body ->> 'CheckoutRequestID'
  )
  returning * into created;

  update transactions
     set payment_method = 'MPESA_STK', payment_status = 'STK_PUSHED'
   where id = p_transaction_id;

  return created;
end;
$$;

/**
 * Ask Daraja what happened to a checkout.
 *
 * Polled by the app while the buyer has their phone in their hand. Safe to
 * call repeatedly: once a payment has settled this returns the stored row
 * without troubling Safaricom again.
 */
create or replace function mpesa_check_payment(p_payment_id uuid)
returns payments
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  caller   uuid := auth.uid();
  current  payments;
  sale     transactions;
  config   mpesa_config;
  stamp    text;
  token    text;
  response extensions.http_response;
  body     jsonb;
  code     integer;
begin
  if caller is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  select * into current from payments where id = p_payment_id;
  if current.id is null then
    raise exception 'No such payment' using errcode = 'P0002';
  end if;

  select * into sale from transactions where id = current.transaction_id;
  if caller not in (sale.buyer_id, sale.seller_id) and not is_admin() then
    raise exception 'This payment is not yours' using errcode = '42501';
  end if;

  -- Settled one way or the other: nothing to ask.
  if current.status not in ('INITIATED', 'STK_PUSHED') then
    return current;
  end if;

  select * into config from mpesa_config where id;
  stamp := to_char(now() at time zone 'Africa/Nairobi', 'YYYYMMDDHH24MISS');
  token := mpesa_access_token();

  select * into response
    from extensions.http((
      'POST',
      mpesa_host() || '/mpesa/stkpushquery/v1/query',
      array[extensions.http_header('Authorization', 'Bearer ' || token)],
      'application/json',
      jsonb_build_object(
        'BusinessShortCode', config.shortcode,
        'Password', mpesa_password(stamp),
        'Timestamp', stamp,
        'CheckoutRequestID', current.checkout_request_id
      )::text
    )::extensions.http_request);

  body := nullif(response.content, '')::jsonb;

  -- While the customer is still deciding, Daraja answers with an error code
  -- meaning "in progress". That is not a failure, so leave the row alone.
  if response.status <> 200 then
    return current;
  end if;

  code := nullif(body ->> 'ResultCode', '')::integer;
  if code is null then
    return current;
  end if;

  update payments
     set result_code = code,
         result_desc = body ->> 'ResultDesc',
         status = case when code = 0 then 'RELEASED'::payment_status
                       when code = 1032 then 'CANCELLED'::payment_status
                       when code = 1037 then 'TIMED_OUT'::payment_status
                       else 'FAILED'::payment_status end,
         completed_at = now()
   where id = p_payment_id
  returning * into current;

  if code = 0 then
    perform mark_transaction_paid(
      current.transaction_id, current.payer_id,
      jsonb_build_object('method', 'MPESA_STK',
                         'checkout_request_id', current.checkout_request_id));
  else
    update transactions
       set payment_status = current.status
     where id = current.transaction_id;
  end if;

  return current;
end;
$$;

-- ---------------------------------------------------------------------------
-- Demonstration only
-- ---------------------------------------------------------------------------

/**
 * Settle a payment without asking Safaricom.
 *
 * For showing the flow before the Daraja credentials are in place. It refuses
 * outright in production, and every row it writes carries `simulated = true`
 * so no report can ever present it as money that actually moved.
 */
create or replace function mpesa_simulate_payment(p_transaction_id uuid)
returns payments
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller  uuid := auth.uid();
  sale    transactions;
  env     text;
  created payments;
begin
  if caller is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  select environment into env from mpesa_config where id;
  if env = 'production' then
    raise exception 'Payments cannot be simulated in production' using errcode = '42501';
  end if;

  select * into sale from transactions where id = p_transaction_id;
  if sale.id is null then
    raise exception 'No such sale' using errcode = 'P0002';
  end if;

  if sale.buyer_id <> caller then
    raise exception 'Only the buyer can pay for this animal' using errcode = '42501';
  end if;

  if sale.status <> 'OFFER_ACCEPTED' then
    raise exception 'This sale is not awaiting payment' using errcode = '42501';
  end if;

  insert into payments (
    transaction_id, payer_id, amount, phone, method, status,
    result_code, result_desc, simulated, completed_at
  )
  values (
    p_transaction_id, caller, sale.agreed_price, '254700000000', 'MPESA_STK', 'RELEASED',
    0, 'Simulated for demonstration', true, now()
  )
  returning * into created;

  perform mark_transaction_paid(
    p_transaction_id, caller,
    jsonb_build_object('method', 'MPESA_STK', 'simulated', true));

  return created;
end;
$$;

-- ---------------------------------------------------------------------------
-- A readable view
-- ---------------------------------------------------------------------------

create or replace view payment_rows
with (security_invoker = on)
as
select
  p.id,
  p.transaction_id,
  a.code          as animal_code,
  p.payer_id,
  payer.full_name as payer_name,
  p.amount,
  p.method,
  p.status,
  p.phone,
  p.checkout_request_id,
  p.mpesa_receipt,
  p.result_code,
  p.result_desc,
  p.simulated,
  p.requested_at,
  p.completed_at,
  p.created_at
from payments p
join transactions t on t.id = p.transaction_id
join animals a on a.id = t.animal_id
left join profiles payer on payer.id = p.payer_id;

grant select on payment_rows to authenticated;
grant execute on function mpesa_request_payment(uuid, text) to authenticated;
grant execute on function mpesa_check_payment(uuid) to authenticated;
grant execute on function mpesa_simulate_payment(uuid) to authenticated;
grant execute on function mpesa_configure(text, text, text, text, text, text) to authenticated;
