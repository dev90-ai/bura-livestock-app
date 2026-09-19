-- ---------------------------------------------------------------------------
-- Correction: a veterinary officer was seeing the haggling
-- ---------------------------------------------------------------------------
--
-- animal_trail folded two different permissions into one flag. A vet needs the
-- TIMES -- a disease investigation is an exercise in working out what was
-- where and when -- but has no business knowing what an animal fetched. Being
-- in the same boolean as the parties gave them both.
--
-- They are now separate, because they answer different questions:
--
--   terms  what was offered, accepted and paid   parties and the county office
--   times  when each thing happened              those, and the veterinary officer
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
  caller uuid := auth.uid();
  target animals;
  terms  boolean;
  times  boolean;
begin
  if caller is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  select a.* into target from animals a where a.id = p_animal_id;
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

  terms := can_see_trade_terms(p_animal_id);
  times := terms or is_vet_officer();

  return query
  select
    e.id,
    e.event_type,
    p.full_name,
    /*
     * Times are a commercial term to a rival buyer: an animal listed by a
     * farmer and re-listed by a trader within the hour states the terms of the
     * trade as plainly as the figures would. They are not a commercial term to
     * a veterinary officer, whose job is working out what was where and when.
     */
    case when times then e.occurred_at else null end,
    row_number() over (order by e.occurred_at)
  from traceability_events e
  left join profiles p on p.id = e.actor_id
  where e.animal_id = p_animal_id
    and (terms or not is_commercial_event(e.event_type))
  order by e.occurred_at desc;
end;
$$;

grant execute on function animal_trail(uuid) to authenticated;
