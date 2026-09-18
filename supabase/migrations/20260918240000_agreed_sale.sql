-- ---------------------------------------------------------------------------
-- Correction: an animal with an agreed sale still took offers
-- ---------------------------------------------------------------------------
--
-- Accepting an offer creates a transaction and supersedes every rival offer
-- standing at that moment. What it did not do was stop NEW ones arriving: the
-- animal stayed OFFER_PENDING, which make_offer accepts, so a second buyer
-- could bid sixteen minutes after the sale was agreed. The seller then tried
-- to accept that too and hit the unique index that exists precisely to stop an
-- animal being sold twice:
--
--   duplicate key value violates unique constraint
--   "transactions_one_live_per_animal"
--
-- The index did its job. Everything in front of it did not: the second buyer
-- was allowed to waste their time, the seller was shown a database error they
-- could do nothing with, and nothing on the marketplace said the animal was
-- already spoken for.
--
-- Three changes, in the order a user meets them:
--
--   1. The marketplace marks it. `animal_rows` now carries `sale_agreed`.
--   2. make_offer refuses, naming the reason.
--   3. respond_to_offer refuses in the same terms, rather than letting the
--      insert fail. Two people can still accept at the same instant; the index
--      remains the thing that decides, and now the loser gets a sentence
--      instead of a constraint name.
-- ---------------------------------------------------------------------------

/**
 * Does this animal already have a sale under way?
 *
 * SECURITY DEFINER because the marketplace has to show this to people who
 * cannot read the transaction itself -- a rival buyer must know the animal is
 * spoken for without learning who agreed it or for how much. A boolean is the
 * whole of what leaks.
 */
create or replace function has_live_sale(p_animal_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from transactions t
     where t.animal_id = p_animal_id
       and t.status not in ('CANCELLED', 'OFFER_REJECTED', 'OFFER_EXPIRED', 'COMPLETED')
  );
$$;

grant execute on function has_live_sale(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- The marketplace says so
-- ---------------------------------------------------------------------------

drop view if exists animal_rows;

create view animal_rows
with (security_invoker = on)
as
select
  a.id,
  a.code,
  a.owner_id,
  s.key                as species_key,
  b.name               as breed_name,
  a.sex,
  a.status,
  a.verification_status,
  a.estimated_age_months,
  a.weight_kg,
  a.colour_markings,
  a.distinguishing_features,
  a.primary_photo_url,
  a.asking_price,
  a.location_id,
  w.name               as ward_name,
  a.verified_by,
  a.verified_at,
  a.registered_at,
  a.created_at,
  a.updated_at,
  owner.full_name      as owner_name,
  -- Spoken for: an offer has been accepted and the sale has not finished.
  has_live_sale(a.id)  as sale_agreed
from animals a
join species s   on s.id = a.species_id
left join breeds b on b.id = a.breed_id
left join locations w on w.id = a.location_id
left join profiles owner on owner.id = a.owner_id;

grant select on animal_rows to authenticated;

-- ---------------------------------------------------------------------------
-- No new offers on an animal that is already sold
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

  -- The seller has already agreed a sale with somebody. Bidding now wastes
  -- the buyer's time and ends in a constraint violation for the seller.
  if has_live_sale(p_animal_id) then
    raise exception 'This animal is already sold. The seller has accepted another offer.'
      using errcode = '42501';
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
-- And none can be accepted either
-- ---------------------------------------------------------------------------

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
       and not has_live_sale(current.animal_id)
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

    if has_live_sale(current.animal_id) then
      raise exception 'This animal is already sold. The sale was agreed with another buyer.'
        using errcode = '42501';
    end if;

    update offers
       set status = 'SUPERSEDED', responded_at = now()
     where id = p_offer_id;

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
    /*
     * Checked here as well as in make_offer, because an offer made before the
     * first acceptance is still sitting in the seller's list afterwards. This
     * is what the seller actually hit: a database error naming a constraint,
     * where a sentence was wanted.
     *
     * Two sellers accepting at the same instant still race, and the unique
     * index still decides. That is the right place for the final word; this is
     * only the part that can be said politely.
     */
    if has_live_sale(current.animal_id) then
      raise exception 'This animal is already sold. You accepted another offer on it.'
        using errcode = '42501';
    end if;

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
-- Tidy what the fault left behind
-- ---------------------------------------------------------------------------
--
-- Offers made on an animal after its sale was agreed can never be answered.
-- They sit in the seller's list looking actionable and fail on every tap.
-- Superseding them is what acceptance would have done had the offer existed
-- at the time.
-- ---------------------------------------------------------------------------

update offers o
   set status = 'SUPERSEDED', responded_at = now()
 where o.status in ('PENDING', 'COUNTERED')
   and has_live_sale(o.animal_id);
