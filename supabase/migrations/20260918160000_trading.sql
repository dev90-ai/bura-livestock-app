-- ---------------------------------------------------------------------------
-- Trading: offers, negotiation, and the transfer of ownership
-- ---------------------------------------------------------------------------
--
-- Until now a trader could browse the marketplace and nothing else. The
-- vocabulary for trade already existed -- `offer_status`, `transaction_status`,
-- the OFFER_* traceability events -- but no table ever used it, so the chain
-- stopped dead at "listed for sale".
--
-- Three rules govern this file:
--
-- 1. AN OFFER IS A STATEMENT BY ITS AUTHOR. The buyer is taken from the
--    session, never from an argument, so an offer cannot be filed in somebody
--    else's name and no one can be made to look like they bid.
--
-- 2. NEGOTIATION IS APPEND-ONLY. A counter-offer is a new row pointing at the
--    one it answers, and the old row becomes SUPERSEDED. Nothing in the
--    negotiation is edited after the fact, because the price history is
--    evidence in a dispute.
--
-- 3. OWNERSHIP MOVES ONLY ALONG A PAID TRANSACTION. This is enforced in the
--    column guard below -- not by hiding a button, and not by trusting the
--    client to ask nicely. It is the single rule the whole traceability claim
--    rests on.
--
-- Payment is deliberately CASH ON COLLECTION only. M-Pesa is out of scope
-- here; when it arrives it adds a payment row and a callback, and changes
-- nothing in this file.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- offers
-- ---------------------------------------------------------------------------

create table offers (
  id              uuid primary key default gen_random_uuid(),
  animal_id       uuid not null references animals (id) on delete cascade,

  buyer_id        uuid not null references profiles (id) on delete restrict,
  seller_id       uuid not null references profiles (id) on delete restrict,

  amount          numeric(12,2) not null check (amount > 0),
  message         text,

  status          offer_status not null default 'PENDING',

  -- The offer this one answers. A counter is a reply, not an edit, so the
  -- whole negotiation reads back as a chain.
  parent_offer_id uuid references offers (id) on delete set null,

  responded_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),

  -- Bidding against yourself is meaningless and, on a marketplace, is how you
  -- fake demand for your own animal.
  constraint offers_not_self check (buyer_id <> seller_id)
);

create index offers_animal_idx on offers (animal_id, created_at desc);
create index offers_buyer_idx  on offers (buyer_id, created_at desc);
create index offers_seller_idx on offers (seller_id, created_at desc);
-- The "needs my answer" queue on both dashboards.
create index offers_pending_idx on offers (seller_id, buyer_id)
  where status in ('PENDING', 'COUNTERED');

create trigger offers_updated_at
  before update on offers
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- transactions
-- ---------------------------------------------------------------------------
--
-- Created when an offer is accepted, and from then on it is the record of the
-- sale. The agreed price is copied rather than referenced: an offer row could
-- in principle be cascaded away with an animal, and a completed sale must
-- outlive that.
-- ---------------------------------------------------------------------------

create table transactions (
  id             uuid primary key default gen_random_uuid(),
  animal_id      uuid not null references animals (id) on delete restrict,

  seller_id      uuid not null references profiles (id) on delete restrict,
  buyer_id       uuid not null references profiles (id) on delete restrict,

  offer_id       uuid references offers (id) on delete set null,

  agreed_price   numeric(12,2) not null check (agreed_price > 0),

  status         transaction_status not null default 'OFFER_ACCEPTED',
  payment_method payment_method not null default 'CASH_ON_COLLECTION',
  payment_status payment_status not null default 'INITIATED',

  paid_at        timestamptz,
  transferred_at timestamptz,
  completed_at   timestamptz,

  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),

  constraint transactions_not_self check (buyer_id <> seller_id)
);

create index transactions_animal_idx on transactions (animal_id, created_at desc);
create index transactions_buyer_idx  on transactions (buyer_id, created_at desc);
create index transactions_seller_idx on transactions (seller_id, created_at desc);

-- One live sale per animal. Two concurrent accepted offers on the same beast
-- is the race that sells one animal to two people.
create unique index transactions_one_live_per_animal
  on transactions (animal_id)
  where status not in ('CANCELLED', 'OFFER_REJECTED', 'OFFER_EXPIRED', 'COMPLETED');

create trigger transactions_updated_at
  before update on transactions
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- The ownership guard, rewritten
-- ---------------------------------------------------------------------------
--
-- The original guard refused every client-side change of owner_id, because at
-- the time there was no legitimate way for ownership to move at all. Now there
-- is exactly one: a transaction whose payment the seller has confirmed.
--
-- Expressing it as a lookup rather than a trusted-caller flag means there is
-- no in-band signal a client could imitate. `transactions` has no INSERT or
-- UPDATE policy for clients, so the only way to bring a qualifying row into
-- existence is to go through the functions below.
-- ---------------------------------------------------------------------------

create or replace function guard_animal_columns()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller_role user_role;
begin
  if coalesce(current_setting('role', true), 'none') not in ('authenticated', 'anon') then
    return new;
  end if;

  select role into caller_role from profiles where id = (select auth.uid());

  if new.code is distinct from old.code then
    raise exception 'An animal code cannot be changed' using errcode = '42501';
  end if;

  if new.registered_at is distinct from old.registered_at then
    raise exception 'Registration date cannot be changed' using errcode = '42501';
  end if;

  if (new.verification_status is distinct from old.verification_status
      or new.verified_by is distinct from old.verified_by
      or new.verified_at is distinct from old.verified_at)
     and caller_role is distinct from 'VET_OFFICER' then
    raise exception 'Only a veterinary officer can verify an animal'
      using errcode = '42501';
  end if;

  if new.owner_id is distinct from old.owner_id then
    if not exists (
      select 1
        from transactions t
       where t.animal_id = new.id
         and t.seller_id = old.owner_id
         and t.buyer_id  = new.owner_id
         and t.status in ('PAYMENT_CONFIRMED', 'OWNERSHIP_TRANSFERRED', 'COMPLETED')
    ) then
      raise exception 'Ownership moves only through a paid sale, recorded by the system'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Making an offer
-- ---------------------------------------------------------------------------

/**
 * Offer to buy a listed animal.
 *
 * Buyers are traders and processors: both legitimately acquire livestock, and
 * a processor buying direct from a farmer is ordinary here. A farmer cannot
 * bid, and nobody can bid on their own animal.
 *
 * The animal moves to OFFER_PENDING, which keeps it visible on the marketplace
 * -- a buyer deciding whether to counter needs to see what is being contested
 * -- while marking it as no longer simply available.
 */
create or replace function make_offer(
  p_animal_id uuid,
  p_amount    numeric,
  p_message   text default null
)
returns offers
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller      uuid := auth.uid();
  caller_role user_role;
  target      animals;
  created     offers;
begin
  if caller is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  select role into caller_role from profiles where id = caller;

  if caller_role not in ('TRADER', 'PROCESSOR') then
    raise exception 'Only a trader or a processor can make an offer'
      using errcode = '42501';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'An offer must have an amount' using errcode = '22023';
  end if;

  select * into target from animals where id = p_animal_id;
  if target.id is null then
    raise exception 'No such animal' using errcode = 'P0002';
  end if;

  if target.owner_id = caller then
    raise exception 'You cannot make an offer on your own animal' using errcode = '42501';
  end if;

  if target.status not in ('AVAILABLE_FOR_SALE', 'OFFER_PENDING') then
    raise exception 'This animal is not for sale' using errcode = '42501';
  end if;

  -- Verification is what a listing means. Belt and braces with
  -- set_animal_listing, because an animal can be flagged after being listed.
  if target.verification_status <> 'VERIFIED' then
    raise exception 'This animal is not verified' using errcode = '42501';
  end if;

  -- One live offer per buyer per animal: raising your bid is a new offer that
  -- supersedes your last, not a second competing one.
  update offers
     set status = 'SUPERSEDED', responded_at = now()
   where animal_id = p_animal_id
     and buyer_id = caller
     and status in ('PENDING', 'COUNTERED');

  insert into offers (animal_id, buyer_id, seller_id, amount, message)
  values (p_animal_id, caller, target.owner_id, p_amount, p_message)
  returning * into created;

  update animals set status = 'OFFER_PENDING'
   where id = p_animal_id and status = 'AVAILABLE_FOR_SALE';

  insert into traceability_events (animal_id, event_type, actor_id, location_id, detail)
  values (p_animal_id, 'OFFER_RECEIVED', caller, target.location_id,
          jsonb_build_object('amount', p_amount, 'offer_id', created.id));

  insert into notifications (profile_id, notification_type, category, title_key, body_key, params, deep_link)
  values (target.owner_id, 'OFFER_RECEIVED', 'TRADING',
          'notification.OFFER_RECEIVED.title', 'notification.OFFER_RECEIVED.body',
          jsonb_build_object('code', target.code, 'amount', p_amount),
          '/animal/' || target.code);

  return created;
end;
$$;

-- ---------------------------------------------------------------------------
-- Answering an offer
-- ---------------------------------------------------------------------------

/**
 * Accept, reject, or counter an offer.
 *
 * Either side may be the responder: the seller answers the buyer's offer, and
 * the buyer answers the seller's counter. Who is entitled to answer is decided
 * from the offer itself -- the responder is whoever did not write it -- so the
 * same function serves both directions without a role argument to get wrong.
 *
 * Accepting creates the transaction and supersedes every rival offer in the
 * same statement, so an animal cannot end up sold twice.
 */
create or replace function respond_to_offer(
  p_offer_id uuid,
  p_action   text,
  p_amount   numeric default null,
  p_message  text default null
)
returns offers
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller    uuid := auth.uid();
  current   offers;
  target    animals;
  counter   offers;
  author    uuid;
  recipient uuid;
begin
  if caller is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  select * into current from offers where id = p_offer_id;
  if current.id is null then
    raise exception 'No such offer' using errcode = 'P0002';
  end if;

  if current.status not in ('PENDING', 'COUNTERED') then
    raise exception 'This offer has already been answered' using errcode = '42501';
  end if;

  -- A COUNTERED offer was written by the seller, so the buyer answers it. A
  -- PENDING one was written by the buyer.
  author := case when current.status = 'COUNTERED' then current.seller_id
                 else current.buyer_id end;
  recipient := case when author = current.buyer_id then current.seller_id
                    else current.buyer_id end;

  if caller <> recipient then
    raise exception 'This offer is not yours to answer' using errcode = '42501';
  end if;

  select * into target from animals where id = current.animal_id;

  if p_action = 'REJECT' then
    update offers
       set status = 'REJECTED', responded_at = now()
     where id = p_offer_id
    returning * into current;

    -- Back on the market unless somebody else is still in the running.
    update animals set status = 'AVAILABLE_FOR_SALE'
     where id = current.animal_id
       and status = 'OFFER_PENDING'
       and not exists (
         select 1 from offers o
          where o.animal_id = current.animal_id
            and o.status in ('PENDING', 'COUNTERED')
       );

    insert into notifications (profile_id, notification_type, category, title_key, body_key, params, deep_link)
    values (author, 'OFFER_REJECTED', 'TRADING',
            'notification.OFFER_REJECTED.title', 'notification.OFFER_REJECTED.body',
            jsonb_build_object('code', target.code, 'amount', current.amount),
            '/animal/' || target.code);

    return current;

  elsif p_action = 'COUNTER' then
    if p_amount is null or p_amount <= 0 then
      raise exception 'A counter-offer must have an amount' using errcode = '22023';
    end if;

    update offers
       set status = 'SUPERSEDED', responded_at = now()
     where id = p_offer_id;

    -- The counter keeps buyer and seller in their original columns -- who is
    -- buying does not change because the seller named a different price --
    -- and COUNTERED records that it is the seller who has just spoken.
    insert into offers (animal_id, buyer_id, seller_id, amount, message, status, parent_offer_id)
    values (current.animal_id, current.buyer_id, current.seller_id,
            p_amount, p_message, 'COUNTERED', p_offer_id)
    returning * into counter;

    insert into traceability_events (animal_id, event_type, actor_id, location_id, detail)
    values (current.animal_id, 'OFFER_RECEIVED', caller, target.location_id,
            jsonb_build_object('amount', p_amount, 'offer_id', counter.id, 'countered', p_offer_id));

    insert into notifications (profile_id, notification_type, category, title_key, body_key, params, deep_link)
    values (author, 'OFFER_COUNTERED', 'TRADING',
            'notification.OFFER_COUNTERED.title', 'notification.OFFER_COUNTERED.body',
            jsonb_build_object('code', target.code, 'amount', p_amount),
            '/animal/' || target.code);

    return counter;

  elsif p_action = 'ACCEPT' then
    update offers
       set status = 'ACCEPTED', responded_at = now()
     where id = p_offer_id
    returning * into current;

    -- Everyone else's bid dies here, in the same transaction as the
    -- acceptance. Leaving them PENDING would let a second one be accepted.
    update offers
       set status = 'SUPERSEDED', responded_at = now()
     where animal_id = current.animal_id
       and id <> p_offer_id
       and status in ('PENDING', 'COUNTERED');

    insert into transactions (animal_id, seller_id, buyer_id, offer_id, agreed_price, status)
    values (current.animal_id, current.seller_id, current.buyer_id,
            current.id, current.amount, 'OFFER_ACCEPTED');

    insert into traceability_events (animal_id, event_type, actor_id, location_id, detail)
    values (current.animal_id, 'OFFER_ACCEPTED', caller, target.location_id,
            jsonb_build_object('amount', current.amount, 'offer_id', current.id));

    insert into notifications (profile_id, notification_type, category, title_key, body_key, params, deep_link)
    values (author, 'OFFER_ACCEPTED', 'TRADING',
            'notification.OFFER_ACCEPTED.title', 'notification.OFFER_ACCEPTED.body',
            jsonb_build_object('code', target.code, 'amount', current.amount),
            '/animal/' || target.code);

    return current;
  end if;

  raise exception 'Unknown action %', p_action using errcode = '22023';
end;
$$;

-- ---------------------------------------------------------------------------
-- Withdrawing an offer
-- ---------------------------------------------------------------------------

create or replace function withdraw_offer(p_offer_id uuid)
returns offers
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller  uuid := auth.uid();
  current offers;
begin
  if caller is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  select * into current from offers where id = p_offer_id;
  if current.id is null then
    raise exception 'No such offer' using errcode = 'P0002';
  end if;

  if current.buyer_id <> caller then
    raise exception 'You can only withdraw your own offer' using errcode = '42501';
  end if;

  if current.status not in ('PENDING', 'COUNTERED') then
    raise exception 'This offer can no longer be withdrawn' using errcode = '42501';
  end if;

  update offers
     set status = 'WITHDRAWN', responded_at = now()
   where id = p_offer_id
  returning * into current;

  update animals set status = 'AVAILABLE_FOR_SALE'
   where id = current.animal_id
     and status = 'OFFER_PENDING'
     and not exists (
       select 1 from offers o
        where o.animal_id = current.animal_id
          and o.status in ('PENDING', 'COUNTERED')
     );

  return current;
end;
$$;

-- ---------------------------------------------------------------------------
-- Payment and transfer
-- ---------------------------------------------------------------------------

/**
 * The seller confirms they have been paid.
 *
 * Cash on collection, so the system cannot observe the payment itself -- only
 * the seller can say it happened. Deliberately the SELLER's act and not the
 * buyer's: a buyer able to declare themselves paid could take an animal for
 * nothing.
 */
create or replace function confirm_payment(p_transaction_id uuid)
returns transactions
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller  uuid := auth.uid();
  current transactions;
  target  animals;
begin
  if caller is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  select * into current from transactions where id = p_transaction_id;
  if current.id is null then
    raise exception 'No such transaction' using errcode = 'P0002';
  end if;

  if current.seller_id <> caller then
    raise exception 'Only the seller can confirm payment' using errcode = '42501';
  end if;

  if current.status <> 'OFFER_ACCEPTED' then
    raise exception 'This sale is not awaiting payment' using errcode = '42501';
  end if;

  update transactions
     set status = 'PAYMENT_CONFIRMED',
         payment_status = 'RELEASED',
         paid_at = now()
   where id = p_transaction_id
  returning * into current;

  select * into target from animals where id = current.animal_id;

  insert into traceability_events (animal_id, event_type, actor_id, location_id, detail)
  values (current.animal_id, 'PAYMENT_CONFIRMED', caller, target.location_id,
          jsonb_build_object('amount', current.agreed_price));

  insert into notifications (profile_id, notification_type, category, title_key, body_key, params, deep_link)
  values (current.buyer_id, 'PAYMENT_CONFIRMED', 'TRADING',
          'notification.PAYMENT_CONFIRMED.title', 'notification.PAYMENT_CONFIRMED.body',
          jsonb_build_object('code', target.code, 'amount', current.agreed_price),
          '/animal/' || target.code);

  return current;
end;
$$;

/**
 * Hand the animal over.
 *
 * The seller's act, and only after payment is confirmed. This is the moment
 * the register changes hands, so it writes the ownership change, the animal's
 * new status and the trail entry in one transaction -- there is no state in
 * which the animal has moved but the trail does not say so.
 */
create or replace function transfer_ownership(p_transaction_id uuid)
returns transactions
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller  uuid := auth.uid();
  current transactions;
  target  animals;
begin
  if caller is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  select * into current from transactions where id = p_transaction_id;
  if current.id is null then
    raise exception 'No such transaction' using errcode = 'P0002';
  end if;

  if current.seller_id <> caller then
    raise exception 'Only the seller can hand over the animal' using errcode = '42501';
  end if;

  if current.status <> 'PAYMENT_CONFIRMED' then
    raise exception 'Payment must be confirmed before the animal changes hands'
      using errcode = '42501';
  end if;

  update animals
     set owner_id = current.buyer_id,
         status = 'SOLD',
         asking_price = null
   where id = current.animal_id
  returning * into target;

  update transactions
     set status = 'COMPLETED',
         transferred_at = now(),
         completed_at = now()
   where id = p_transaction_id
  returning * into current;

  insert into traceability_events (animal_id, event_type, actor_id, location_id, detail)
  values (current.animal_id, 'OWNERSHIP_TRANSFERRED', caller, target.location_id,
          jsonb_build_object('from', current.seller_id, 'to', current.buyer_id,
                             'amount', current.agreed_price));

  insert into notifications (profile_id, notification_type, category, title_key, body_key, params, deep_link)
  values (current.buyer_id, 'OWNERSHIP_TRANSFERRED', 'TRADING',
          'notification.OWNERSHIP_TRANSFERRED.title', 'notification.OWNERSHIP_TRANSFERRED.body',
          jsonb_build_object('code', target.code),
          '/animal/' || target.code);

  return current;
end;
$$;

-- ---------------------------------------------------------------------------
-- Readable views
-- ---------------------------------------------------------------------------
--
-- security_invoker so each view inherits the caller RLS. Without it these
-- would hand every offer in the county to anyone who selected from them.
-- ---------------------------------------------------------------------------

create or replace view offer_rows
with (security_invoker = on)
as
select
  o.id,
  o.animal_id,
  a.code            as animal_code,
  s.key             as species_key,
  o.buyer_id,
  buyer.full_name   as buyer_name,
  o.seller_id,
  seller.full_name  as seller_name,
  o.amount,
  o.message,
  o.status,
  o.parent_offer_id,
  o.responded_at,
  o.created_at
from offers o
join animals a on a.id = o.animal_id
join species s on s.id = a.species_id
left join profiles buyer  on buyer.id  = o.buyer_id
left join profiles seller on seller.id = o.seller_id;

create or replace view transaction_rows
with (security_invoker = on)
as
select
  t.id,
  t.animal_id,
  a.code            as animal_code,
  s.key             as species_key,
  t.seller_id,
  seller.full_name  as seller_name,
  t.buyer_id,
  buyer.full_name   as buyer_name,
  t.agreed_price,
  t.status,
  t.payment_method,
  t.payment_status,
  t.paid_at,
  t.transferred_at,
  t.completed_at,
  t.created_at
from transactions t
join animals a on a.id = t.animal_id
join species s on s.id = a.species_id
left join profiles buyer  on buyer.id  = t.buyer_id
left join profiles seller on seller.id = t.seller_id;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table offers enable row level security;
alter table transactions enable row level security;

/* ----- offers ----- */

-- The two parties to a negotiation, and nobody else. A rival bidder must not
-- be able to read the price they are bidding against.
create policy "offers: parties read own"
  on offers for select
  to authenticated
  using (buyer_id = (select auth.uid()) or seller_id = (select auth.uid()));

-- The county register, for oversight and disputes.
create policy "offers: admin reads all"
  on offers for select
  to authenticated
  using (is_admin());

-- No INSERT, UPDATE or DELETE policy. Offers are written by make_offer(),
-- answered by respond_to_offer() and retracted by withdraw_offer(), each of
-- which checks who the caller is. A client that could UPDATE an offer directly
-- could accept one on the seller behalf.

/* ----- transactions ----- */

create policy "transactions: parties read own"
  on transactions for select
  to authenticated
  using (buyer_id = (select auth.uid()) or seller_id = (select auth.uid()));

create policy "transactions: admin reads all"
  on transactions for select
  to authenticated
  using (is_admin());

-- Likewise no write policy: a transaction advances only through the functions
-- above, which is what makes the ownership guard lookup trustworthy.

grant execute on function make_offer(uuid, numeric, text) to authenticated;
grant execute on function respond_to_offer(uuid, text, numeric, text) to authenticated;
grant execute on function withdraw_offer(uuid) to authenticated;
grant execute on function confirm_payment(uuid) to authenticated;
grant execute on function transfer_ownership(uuid) to authenticated;
grant select on offer_rows to authenticated;
grant select on transaction_rows to authenticated;
