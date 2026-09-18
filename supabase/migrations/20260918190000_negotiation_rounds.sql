-- ---------------------------------------------------------------------------
-- Correction: a negotiation could not go past two rounds
-- ---------------------------------------------------------------------------
--
-- `respond_to_offer` decides who may answer an offer from its status: PENDING
-- means the buyer spoke last, so the seller answers; COUNTERED means the
-- seller spoke last, so the buyer answers.
--
-- The COUNTER branch then wrote 'COUNTERED' unconditionally, whoever was
-- countering. So a buyer countering the seller's counter produced a row that
-- claimed the seller had spoken -- and the function asked the buyer to answer
-- their own offer. The seller was refused with "This offer is not yours to
-- answer", and the haggling stopped dead at round three.
--
-- Which is exactly the thing being negotiated: a trader says 45,000, the
-- farmer says 50,000, the trader says 47,000, and so on until somebody agrees.
--
-- The fix is one expression: the status of a counter records WHO WROTE IT.
--
--   seller counters -> COUNTERED, and the buyer answers
--   buyer counters  -> PENDING,   and the seller answers
--
-- A separate migration rather than an edit to the applied one, for the usual
-- reason: rewriting history leaves the files and the database disagreeing.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- Who wrote this offer
-- ---------------------------------------------------------------------------
--
-- Until now the author was inferred from the status: PENDING meant the buyer,
-- COUNTERED meant the seller. That works while an offer is live and stops
-- working the moment it is answered -- a SUPERSEDED row could have been
-- written by either side, and the thread had no way to say which.
--
-- Recording it removes the guess. Existing rows are backfilled by the same
-- inference, which is correct for them because the bug above meant no buyer
-- had ever successfully written a counter.
-- ---------------------------------------------------------------------------

alter table offers
  add column if not exists created_by uuid references profiles (id) on delete set null;

update offers
   set created_by = case when status = 'COUNTERED' then seller_id else buyer_id end
 where created_by is null;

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
  caller       uuid := auth.uid();
  current      offers;
  target       animals;
  counter      offers;
  author       uuid;
  recipient    uuid;
  caller_sells boolean;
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

  author := case when current.status = 'COUNTERED' then current.seller_id
                 else current.buyer_id end;
  recipient := case when author = current.buyer_id then current.seller_id
                    else current.buyer_id end;

  if caller <> recipient then
    raise exception 'This offer is not yours to answer' using errcode = '42501';
  end if;

  -- Who the caller is in this trade decides how their counter is recorded.
  caller_sells := caller = current.seller_id;

  select * into target from animals where id = current.animal_id;

  if p_action = 'REJECT' then
    update offers
       set status = 'REJECTED', responded_at = now()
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

    -- Buyer and seller keep their original columns: who is buying does not
    -- change because somebody named a different price. Only the status moves,
    -- and it is the record of whose turn it now is.
    insert into offers (animal_id, buyer_id, seller_id, amount, message, status,
                        parent_offer_id, created_by)
    values (current.animal_id, current.buyer_id, current.seller_id,
            p_amount, p_message,
            case when caller_sells then 'COUNTERED'::offer_status
                 else 'PENDING'::offer_status end,
            p_offer_id, caller)
    returning * into counter;

    insert into traceability_events (animal_id, event_type, actor_id, location_id, detail)
    values (current.animal_id, 'OFFER_RECEIVED', caller, target.location_id,
            jsonb_build_object('amount', p_amount, 'offer_id', counter.id,
                               'countered', p_offer_id));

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
-- make_offer, recording its author
-- ---------------------------------------------------------------------------
--
-- Unchanged except for the new column. Without this a fresh offer would carry
-- a null author and the thread would not know who opened the bidding.
-- ---------------------------------------------------------------------------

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

  if target.verification_status <> 'VERIFIED' then
    raise exception 'This animal is not verified' using errcode = '42501';
  end if;

  update offers
     set status = 'SUPERSEDED', responded_at = now()
   where animal_id = p_animal_id
     and buyer_id = caller
     and status in ('PENDING', 'COUNTERED');

  insert into offers (animal_id, buyer_id, seller_id, amount, message, created_by)
  values (p_animal_id, caller, target.owner_id, p_amount, p_message, caller)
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
-- The negotiation, as one readable thread
-- ---------------------------------------------------------------------------
--
-- Both parties want to see the haggling in order: who said what, when, and
-- how far apart they still are. The round number is computed here rather than
-- stored, because it is a property of the chain and a stored copy is one more
-- thing that can disagree with it.
-- ---------------------------------------------------------------------------

create or replace view negotiation_rows
with (security_invoker = on)
as
select
  o.id,
  o.animal_id,
  a.code           as animal_code,
  o.buyer_id,
  buyer.full_name  as buyer_name,
  o.seller_id,
  seller.full_name as seller_name,
  o.amount,
  o.message,
  o.status,
  o.parent_offer_id,
  o.created_by     as author_id,
  case when o.created_by = o.seller_id then 'SELLER' else 'BUYER' end as author_side,
  row_number() over (partition by o.animal_id, o.buyer_id order by o.created_at) as round,
  o.responded_at,
  o.created_at
from offers o
join animals a on a.id = o.animal_id
left join profiles buyer  on buyer.id  = o.buyer_id
left join profiles seller on seller.id = o.seller_id;

grant select on negotiation_rows to authenticated;
