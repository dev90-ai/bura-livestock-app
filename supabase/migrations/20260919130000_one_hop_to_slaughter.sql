-- ---------------------------------------------------------------------------
-- Livestock moves toward slaughter, never sideways and never back
-- ---------------------------------------------------------------------------
--
-- The route livestock actually takes in this county:
--
--   farmer -> trader -> processor     the normal one
--   farmer -> processor               the exception, for a farm big enough
--                                     to be worth the abattoir's phone call
--
-- A trader exists because thirty smallholders in four wards cannot each sell
-- one goat to an abattoir. The trader buys low across the wards, carries the
-- risk and the lorry, and sells the lot high in one delivery. The farmer gets
-- cash today instead of waiting for the abattoir to want thirty goats.
--
-- Two earlier attempts got this wrong in opposite directions:
--
--   Letting any owner re-list made the processor a livestock dealer, which
--   leaves the trader with no job.
--
--   Making a farmer's sale final left every animal a trader bought unable to
--   reach an abattoir through the app. The trade still happened, over the
--   phone, and the chain simply stopped — on a platform whose whole purpose is
--   following an animal to a cut of meat.
--
-- So: one further hop, one direction.
--
--   A FARMER lists.    A trader or a processor may bid.
--   A TRADER lists.    Only a processor may bid.
--   A PROCESSOR never lists. They buy to slaughter, not to deal.
--
-- Trader to trader is refused by the same rule, without naming it: a trader's
-- animal takes offers from processors only.
-- ---------------------------------------------------------------------------

create or replace function set_animal_listing(
  p_animal_id    uuid,
  p_list         boolean,
  p_asking_price numeric default null
)
returns animals
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller      uuid := auth.uid();
  caller_role user_role;
  current     animals;
  updated     animals;
begin
  if caller is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  select * into current from animals where id = p_animal_id;
  if current.id is null then
    raise exception 'No such animal' using errcode = 'P0002';
  end if;

  if current.owner_id <> caller then
    raise exception 'You can only list an animal you own' using errcode = '42501';
  end if;

  if p_list then
    select role into caller_role from profiles where id = caller;

    if caller_role = 'PROCESSOR' then
      raise exception 'A processing facility buys livestock to slaughter, not to sell on'
        using errcode = '42501';
    end if;

    if caller_role not in ('FARMER', 'TRADER') then
      raise exception 'Only a farmer or a trader can put livestock on the marketplace'
        using errcode = '42501';
    end if;

    if current.verification_status <> 'VERIFIED' then
      raise exception 'This animal must be verified by a veterinary officer before it can be listed'
        using errcode = '42501';
    end if;

    -- SOLD is how an animal sits in a trader's hands between buying it and
    -- selling it on. A farmer can never hold one in that state, because
    -- selling is what put it there.
    if current.status not in ('REGISTERED', 'VERIFIED', 'SOLD') then
      case current.status
        when 'AVAILABLE_FOR_SALE' then
          raise exception 'This animal is already on the marketplace' using errcode = '42501';
        when 'OFFER_PENDING' then
          raise exception 'This animal already has an offer on it' using errcode = '42501';
        when 'RECEIVED', 'SLAUGHTERED', 'PROCESSED' then
          raise exception 'This animal has already gone to a processing facility'
            using errcode = '42501';
        when 'FLAGGED' then
          raise exception 'This animal has been flagged by a veterinary officer and cannot be sold'
            using errcode = '42501';
        when 'STOLEN' then
          raise exception 'This animal is reported stolen' using errcode = '42501';
        when 'DECEASED' then
          raise exception 'This animal is recorded as deceased' using errcode = '42501';
        else
          raise exception 'This animal cannot be listed from its current state'
            using errcode = '42501';
      end case;
    end if;

    if p_asking_price is null or p_asking_price <= 0 then
      raise exception 'An asking price is required' using errcode = '22023';
    end if;
  end if;

  update animals
     set status = case when p_list then 'AVAILABLE_FOR_SALE'::animal_status
                       else 'VERIFIED'::animal_status end,
         asking_price = case when p_list then p_asking_price else null end
   where id = p_animal_id
  returning * into updated;

  insert into traceability_events (animal_id, event_type, actor_id, location_id, detail)
  values (p_animal_id,
          case when p_list then 'LISTED_FOR_SALE'::trace_event_type
               else 'LISTING_WITHDRAWN'::trace_event_type end,
          caller, updated.location_id,
          jsonb_build_object('asking_price', p_asking_price,
                             -- A buyer can see the animal has changed hands
                             -- before, which is the point of allowing it.
                             'resale', current.status = 'SOLD'));

  return updated;
end;
$$;

-- ---------------------------------------------------------------------------
-- Who may bid depends on who is selling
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
  owner_role  user_role;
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

  if has_live_sale(p_animal_id) then
    raise exception 'This animal is already sold. The seller has accepted another offer.'
      using errcode = '42501';
  end if;

  /*
   * The one-hop rule.
   *
   * An animal already in a trader's hands has had its one move sideways. The
   * only place left for it is an abattoir, so a trader's listing takes offers
   * from processors alone — which refuses trader-to-trader without needing a
   * rule of its own.
   */
  select role into owner_role from profiles where id = target.owner_id;

  if owner_role = 'TRADER' and caller_role <> 'PROCESSOR' then
    raise exception 'This animal is already with a trader. Only a processing facility can buy it now.'
      using errcode = '42501';
  end if;

  if owner_role = 'PROCESSOR' then
    raise exception 'Livestock at a processing facility is not for sale' using errcode = '42501';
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
-- The marketplace has to show who is selling
-- ---------------------------------------------------------------------------
--
-- A trader browsing the market must not be offered a button that leads to a
-- refusal. The owner's role decides whether they can bid, so the row carries
-- it. It is not private: a buyer can already see the seller's name.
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
  owner.role           as owner_role,
  has_live_sale(a.id)  as sale_agreed
from animals a
join species s   on s.id = a.species_id
left join breeds b on b.id = a.breed_id
left join locations w on w.id = a.location_id
left join profiles owner on owner.id = a.owner_id;

grant select on animal_rows to authenticated;
