-- ---------------------------------------------------------------------------
-- Correction: the buyer could not see their own offer being accepted
-- ---------------------------------------------------------------------------
--
-- Narrowing the commercial events went one step too far. The actor on
-- OFFER_ACCEPTED and PAYMENT_CONFIRMED is the SELLER -- they are the one who
-- accepts and who confirms the money arrived -- so a buyer reading their own
-- purchase saw the offer they made and then nothing. The two events that tell
-- them the sale is real were hidden from the person it most concerns.
--
-- Both parties to a sale can see its events. A buyer who bid and lost is not a
-- party: they have no transaction, so they still see only the offer they made
-- themselves and never the one that beat it.
-- ---------------------------------------------------------------------------

/**
 * Is the caller one of the two people in a sale of this animal?
 *
 * SECURITY DEFINER because it is called from a policy: row level security
 * applies inside a policy's own subqueries, and `transactions` is closed to
 * everyone but its parties -- so an unprivileged read of it from in here would
 * answer "no" for exactly the people this is meant to admit.
 */
create or replace function is_sale_party(p_animal_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from transactions t
     where t.animal_id = p_animal_id
       and (select auth.uid()) in (t.buyer_id, t.seller_id)
  );
$$;

grant execute on function is_sale_party(uuid) to authenticated;

drop policy if exists "traceability_events: readable with the animal" on traceability_events;

create policy "traceability_events: readable with the animal"
  on traceability_events for select
  to authenticated
  using (
    -- Whoever performed the act can always read their own entry.
    actor_id = (select auth.uid())
    -- Both sides of a sale can read what happened in it.
    or is_sale_party(traceability_events.animal_id)
    or exists (
      select 1 from animals a
       where a.id = traceability_events.animal_id
         and (
           a.owner_id = (select auth.uid())
           or is_admin()
           -- Disease control needs the whole county, but not the haggling.
           or (is_vet_officer() and not is_commercial_event(traceability_events.event_type))
           -- The public provenance of anything on the market.
           or (
             a.status in ('AVAILABLE_FOR_SALE', 'OFFER_PENDING')
             and not is_commercial_event(traceability_events.event_type)
           )
         )
    )
  );
