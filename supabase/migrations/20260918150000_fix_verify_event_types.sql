-- ---------------------------------------------------------------------------
-- Correction: verify_animal wrote trace event types that do not exist
-- ---------------------------------------------------------------------------
--
-- The previous migration used 'ANIMAL_VERIFIED' and 'FLAGGED' as
-- `trace_event_type` values. 'ANIMAL_VERIFIED' belongs to `notification_type`,
-- not to the traceability vocabulary, so every call to verify_animal failed
-- with "invalid input value for enum trace_event_type".
--
-- The correct values are 'VERIFIED' and 'VERIFICATION_REJECTED'.
--
-- Written as a separate migration rather than an edit to the previous one:
-- that migration has already run against the live project, and rewriting
-- applied history would leave the file and the database disagreeing about
-- what happened.
-- ---------------------------------------------------------------------------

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
          case when p_passed then 'VERIFIED'::trace_event_type
               else 'VERIFICATION_REJECTED'::trace_event_type end,
          caller, updated.location_id,
          jsonb_build_object('notes', p_notes));

  return updated;
end;
$$;

grant execute on function verify_animal(uuid, boolean, text) to authenticated;
