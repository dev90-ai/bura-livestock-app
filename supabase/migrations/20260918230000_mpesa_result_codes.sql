-- ---------------------------------------------------------------------------
-- Correction: two faults found by actually using the thing
-- ---------------------------------------------------------------------------
--
-- 1. "STILL UNDER PROCESSING" WAS RECORDED AS A FAILURE.
--
--    While a customer is looking at the PIN prompt, the STK query answers with
--    ResultCode 4999 -- "The transaction is still under processing" -- and
--    sometimes with 500.001.1001, which means the same thing. Neither is an
--    outcome. mpesa_check_payment treated every non-zero code as failure, so a
--    payment was marked FAILED while the buyer was still deciding, and the
--    poller stopped asking. The buyer could then enter their PIN, pay, and the
--    system would still say the payment failed.
--
--    Those codes now leave the payment pending, so polling continues until
--    Safaricom gives a real answer.
--
-- 2. THE PUSH ITSELF WAS REJECTED WITH 1025.
--
--    Daraja caps TransactionDesc at 13 characters. It was being sent
--    'Bura Livestock COW-000008' -- 25 -- and Safaricom answered "Error
--    Occurred while sending push request", which says nothing about length.
--    AccountReference is capped at 12 and was already trimmed; the description
--    was not.
--
-- A third fault is guarded against rather than observed: ResultCode is not
-- always an integer. 500.001.1001 would have raised on the cast, turning a
-- status check into an exception. It is now parsed only when it is a plain
-- number, and treated as "no answer yet" otherwise.
-- ---------------------------------------------------------------------------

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
        'Amount', greatest(1, ceil(sale.agreed_price))::bigint,
        'PartyA', msisdn,
        'PartyB', config.shortcode,
        'PhoneNumber', msisdn,
        'CallBackURL', config.callback_url,
        -- Daraja caps these at 12 and 13 characters. Over either, the push is
        -- refused with 1025, which does not mention length.
        'AccountReference', left(coalesce(target.code, config.account_ref), 12),
        'TransactionDesc', left(coalesce(target.code, 'Livestock'), 13)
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
  raw      text;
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

  if response.status <> 200 then
    return current;
  end if;

  raw := body ->> 'ResultCode';

  -- Not every ResultCode is an integer. 500.001.1001 is a real one, and
  -- casting it would turn a status check into an exception.
  if raw is null or raw !~ '^[0-9]+$' then
    return current;
  end if;

  code := raw::integer;

  /*
   * 4999 means Safaricom has not finished, not that anything went wrong. The
   * customer is most likely still looking at the PIN prompt. Recording it as a
   * failure stopped the poller and left a payment marked failed that the buyer
   * then went on to complete.
   */
  if code = 4999 then
    return current;
  end if;

  update payments
     set result_code = code,
         result_desc = body ->> 'ResultDesc',
         mpesa_receipt = coalesce(body ->> 'MpesaReceiptNumber', mpesa_receipt),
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

/**
 * What a result code means, in words a buyer can act on.
 *
 * Safaricom's own descriptions are written for developers: "Error Occurred
 * while sending push request" tells somebody holding a phone nothing at all.
 */
create or replace function mpesa_result_message(p_code integer, p_fallback text default null)
returns text
language sql
immutable
as $$
  select case p_code
    when 0    then 'Paid'
    when 1    then 'There was not enough money in the M-Pesa account.'
    when 1032 then 'The prompt was cancelled on the phone.'
    when 1037 then 'The prompt expired before it was answered.'
    when 2001 then 'The M-Pesa PIN was wrong.'
    when 1025 then 'M-Pesa could not send the prompt. Try again.'
    when 1019 then 'The transaction expired. Try again.'
    else coalesce(p_fallback, 'The payment did not go through.')
  end;
$$;

grant execute on function mpesa_result_message(integer, text) to authenticated;
