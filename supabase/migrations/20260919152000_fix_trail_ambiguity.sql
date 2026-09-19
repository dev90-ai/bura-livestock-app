-- ---------------------------------------------------------------------------
-- Correction: animal_trail could not run
-- ---------------------------------------------------------------------------
--
-- The function declares an output column named `id`, and its first statement
-- was `select * into target from animals where id = p_animal_id`. In plpgsql
-- an output column is a variable, so that bare `id` matched both the variable
-- and the table column:
--
--   column reference "id" is ambiguous
--
-- Every call failed, which the app swallowed as an empty trail — so the animal
-- history simply rendered blank rather than reporting anything. The lookup is
-- now qualified against the table.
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
  caller     uuid := auth.uid();
  target     animals;
  privileged boolean;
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
