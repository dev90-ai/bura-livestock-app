-- ---------------------------------------------------------------------------
-- A rival can see the animal's history, not what it is being offered
-- ---------------------------------------------------------------------------
--
-- The traceability trail is readable by anyone signed in once an animal is
-- listed, and that is deliberate: a buyer must be able to inspect where a beast
-- came from and what a vet said about it before committing money. Provenance is
-- the product.
--
-- But the same trail also carries OFFER_RECEIVED, OFFER_ACCEPTED and
-- PAYMENT_CONFIRMED, with the actor's name against them and the amount in the
-- detail. So a brand-new account with no livestock of its own could open the
-- app and read, in order: who offered on a listed animal, that the offer was
-- accepted, and that payment went through.
--
-- That undoes the care taken elsewhere. `offers` and `transactions` are closed
-- to everyone but the two parties, and `has_live_sale` was written to return a
-- bare boolean precisely so a rival learns an animal is spoken for without
-- learning the price. The trail was telling them anyway, in sentences.
--
-- Provenance stays public for a listed animal. Commercial events narrow to the
-- people who were actually part of them, plus the county register.
-- ---------------------------------------------------------------------------

/**
 * Does this event describe a negotiation rather than the animal's history?
 *
 * Kept as a function so the list lives in one place: the policy below and any
 * future report have to agree about what counts as commercially sensitive.
 */
create or replace function is_commercial_event(p_type trace_event_type)
returns boolean
language sql
immutable
as $$
  select p_type in (
    'OFFER_RECEIVED',
    'OFFER_ACCEPTED',
    'PAYMENT_CONFIRMED'
  );
$$;

grant execute on function is_commercial_event(trace_event_type) to authenticated;

drop policy if exists "traceability_events: readable with the animal" on traceability_events;

create policy "traceability_events: readable with the animal"
  on traceability_events for select
  to authenticated
  using (
    -- Whoever performed the act can always see their own entry: a buyer must be
    -- able to read back the offer they made.
    actor_id = (select auth.uid())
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
