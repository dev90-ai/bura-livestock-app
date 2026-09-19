-- ---------------------------------------------------------------------------
-- One route to the abattoir, and commercial terms that stay between the parties
-- ---------------------------------------------------------------------------
--
-- Two changes that only work together.
--
-- FIRST: livestock reaches a processing facility through a trader, and only
-- through a trader.
--
--   farmer -> trader -> processor     the only route
--   farmer -> processor               removed
--
-- A trader buys low across the wards, carries the lorry and the risk, and sells
-- high in one delivery. That margin is the entire reason the role exists. An
-- abattoir able to shop the same farmers directly is an abattoir that never
-- needs a trader, and at this county's scale -- a handful of animals rather
-- than a lorry-load -- the aggregation a trader is actually paid for is
-- invisible, so the margin reads as a markup.
--
-- SECOND: what anybody paid is private.
--
-- Removing the direct route is not enough on its own. `LISTED_FOR_SALE` was a
-- public event and carried the asking price in its detail, so a processor could
-- open a trader's animal, read its trail, and find the figure the farmer had
-- listed it at. The trader would be negotiating with their purchase price on
-- the table.
--
-- Times go too, for the same reason a price does: a trail showing an animal
-- listed by a farmer and re-listed by a trader within the hour describes the
-- terms of the trade as plainly as the numbers would.
--
-- WHAT REMAINS PUBLIC, and it is the product: an animal was registered, a
-- veterinary officer cleared it, it changed hands, it was inspected,
-- slaughtered, batched. Provenance in full, commercial terms in none. A
-- butchery can verify where a carcass came from without learning what the
-- abattoir paid for it.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- The route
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

  select role into owner_role from profiles where id = target.owner_id;

  -- Farm stock is bought by traders. A processing facility buys from a trader.
  if owner_role = 'FARMER' and caller_role <> 'TRADER' then
    raise exception 'Livestock on a farm is bought through a trader'
      using errcode = '42501';
  end if;

  -- An animal in a trader's hands has had its one move sideways; the only place
  -- left for it is an abattoir. This also refuses trader-to-trader.
  if owner_role = 'TRADER' and caller_role <> 'PROCESSOR' then
    raise exception 'This animal is with a trader. Only a processing facility can buy it now.'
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
-- Who may see the terms
-- ---------------------------------------------------------------------------

/**
 * May the caller see prices and times on this animal's trail?
 *
 * The people who were in the trade, and the county office that adjudicates it.
 * A veterinary officer is not on this list: their business is the animal's
 * health, not what it fetched.
 */
create or replace function can_see_trade_terms(p_animal_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    is_admin()
    or is_sale_party(p_animal_id)
    or exists (
      select 1 from animals a
       where a.id = p_animal_id and a.owner_id = (select auth.uid())
    );
$$;

grant execute on function can_see_trade_terms(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- The trail as a buyer sees it
-- ---------------------------------------------------------------------------
--
-- A function rather than a view because the redaction depends on the caller,
-- and because it lets the base table close entirely to outsiders. Row level
-- security can hide rows; it cannot blank a column, and `detail` is where the
-- money is.
-- ---------------------------------------------------------------------------

create or replace function animal_trail(p_animal_id uuid)
returns table (
  id          uuid,
  event_type  trace_event_type,
  actor_name  text,
  occurred_at timestamptz,
  step        bigint
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller    uuid := auth.uid();
  target    animals;
  privileged boolean;
begin
  if caller is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  select * into target from animals where id = p_animal_id;
  if target.id is null then
    raise exception 'No such animal' using errcode = 'P0002';
  end if;

  -- Readable by the people it concerns, and publicly while it is on the market
  -- so a buyer can check it before committing money.
  if not (
    target.owner_id = caller
    or is_admin()
    or is_vet_officer()
    or is_sale_party(p_animal_id)
    or target.status in ('AVAILABLE_FOR_SALE', 'OFFER_PENDING')
  ) then
    raise exception 'This animal is not yours to inspect' using errcode = '42501';
  end if;

  privileged := is_admin() or is_vet_officer() or can_see_trade_terms(p_animal_id);

  return query
  select
    e.id,
    e.event_type,
    p.full_name,
    -- Times are a commercial term here. An animal listed by a farmer and
    -- re-listed by a trader within the hour states the terms of the trade as
    -- plainly as the figures would.
    case when privileged then e.occurred_at else null end,
    row_number() over (order by e.occurred_at)
  from traceability_events e
  left join profiles p on p.id = e.actor_id
  where e.animal_id = p_animal_id
    and (privileged or not is_commercial_event(e.event_type))
  order by e.occurred_at desc;
end;
$$;

grant execute on function animal_trail(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- And the table itself stops answering outsiders
-- ---------------------------------------------------------------------------
--
-- Previously a listed animal's whole trail was readable straight from the
-- table, `detail` and all. The redaction above would have been decoration while
-- that remained true.
-- ---------------------------------------------------------------------------

drop policy if exists "traceability_events: readable with the animal" on traceability_events;

create policy "traceability_events: readable by the people it concerns"
  on traceability_events for select
  to authenticated
  using (
    actor_id = (select auth.uid())
    or is_sale_party(traceability_events.animal_id)
    or exists (
      select 1 from animals a
       where a.id = traceability_events.animal_id
         and (
           a.owner_id = (select auth.uid())
           or is_admin()
           or (is_vet_officer() and not is_commercial_event(traceability_events.event_type))
         )
    )
  );
