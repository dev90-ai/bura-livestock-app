-- ---------------------------------------------------------------------------
-- The acts that move an animal through the chain
-- ---------------------------------------------------------------------------
--
-- Each of these is a function rather than an UPDATE from the client, for the
-- same reason throughout: the act and its record in the traceability trail must
-- happen together or not at all. A client that could do one without the other
-- could verify an animal leaving no trace of who verified it, or list one with
-- no record that it was ever offered.
--
-- They are SECURITY DEFINER because they write to the insert-only trail, and
-- each checks the caller's role itself rather than trusting the caller.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- A readable view of an animal
-- ---------------------------------------------------------------------------
--
-- security_invoker so the view inherits the caller's RLS rather than bypassing
-- it. Without that word, every animal in the county would be readable through
-- this view by anyone — the exact defect a SECURITY DEFINER view introduces.
-- ---------------------------------------------------------------------------

create or replace view animal_rows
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
  owner.full_name      as owner_name
from animals a
join species s   on s.id = a.species_id
left join breeds b on b.id = a.breed_id
left join locations w on w.id = a.location_id
left join profiles owner on owner.id = a.owner_id;

-- ---------------------------------------------------------------------------
-- Veterinary verification
-- ---------------------------------------------------------------------------

/**
 * Verify or reject an animal.
 *
 * The single most consequential act in the system: verification is what allows
 * an animal onto the marketplace, and flagging is what keeps a suspected
 * disease out of the food chain. Restricted to veterinary officers, and the
 * officer is taken from the session rather than from an argument, so a record
 * can never be filed under somebody else's name.
 */
create or replace function verify_animal(
  p_animal_id uuid,
  p_passed    boolean,
  p_notes     text default null
)
returns animals
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller  uuid := auth.uid();
  updated animals;
begin
  if caller is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  if not is_vet_officer() then
    raise exception 'Only a veterinary officer can verify an animal'
      using errcode = '42501';
  end if;

  update animals
     set verification_status = case when p_passed then 'VERIFIED'::verification_status
                                    else 'REJECTED'::verification_status end,
         verified_by = caller,
         verified_at = now(),
         -- A passed animal becomes VERIFIED and can be listed. A failed one is
         -- FLAGGED, which blocks it from trade entirely.
         status = case
                    when p_passed and status = 'REGISTERED' then 'VERIFIED'::animal_status
                    when not p_passed then 'FLAGGED'::animal_status
                    else status
                  end
   where id = p_animal_id
  returning * into updated;

  if updated.id is null then
    raise exception 'No such animal' using errcode = 'P0002';
  end if;

  insert into health_records (animal_id, record_type, officer_id, result, notes)
  values (p_animal_id, 'ROUTINE_EXAMINATION', caller,
          case when p_passed then 'PASS'::inspection_result else 'REJECT'::inspection_result end,
          p_notes);

  insert into traceability_events (animal_id, event_type, actor_id, location_id, detail)
  values (p_animal_id,
          case when p_passed then 'ANIMAL_VERIFIED'::trace_event_type
               else 'FLAGGED'::trace_event_type end,
          caller, updated.location_id,
          jsonb_build_object('notes', p_notes));

  return updated;
end;
$$;

-- ---------------------------------------------------------------------------
-- Listing and unlisting
-- ---------------------------------------------------------------------------

/**
 * Put an animal on the marketplace, or take it off.
 *
 * An unverified animal cannot be listed. That rule lives here rather than in
 * the interface, because it is the rule that gives a buyer any reason to trust
 * the listing at all.
 */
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
  caller  uuid := auth.uid();
  current animals;
  updated animals;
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
    if current.verification_status <> 'VERIFIED' then
      raise exception 'This animal must be verified by a veterinary officer before it can be listed'
        using errcode = '42501';
    end if;
    if current.status not in ('VERIFIED', 'REGISTERED') then
      raise exception 'This animal cannot be listed from its current state'
        using errcode = '42501';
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
          jsonb_build_object('asking_price', p_asking_price));

  return updated;
end;
$$;

grant execute on function verify_animal(uuid, boolean, text) to authenticated;
grant execute on function set_animal_listing(uuid, boolean, numeric) to authenticated;
grant select on animal_rows to authenticated;
