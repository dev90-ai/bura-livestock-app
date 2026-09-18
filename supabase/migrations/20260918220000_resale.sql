-- ---------------------------------------------------------------------------
-- Resale: a trader can sell on what they have bought
-- ---------------------------------------------------------------------------
--
-- The chain was a dead end at the trader. `transfer_ownership` leaves an
-- animal SOLD, and `set_animal_listing` accepted only REGISTERED or VERIFIED —
-- so a trader could buy livestock and never put it back on the market. Stock
-- went in and could not come out, which makes the trader's whole role
-- pointless and leaves the processor reachable only direct from a farmer.
--
-- SOLD now joins the list. Nothing about food safety changes: the animal was
-- verified by a veterinary officer before its first sale, that verification is
-- still on the record, and re-listing cannot alter it — the column guard still
-- refuses any change to verification except by a vet.
--
-- What is NOT allowed is re-listing an animal that has reached a facility or
-- been taken out of the food chain. RECEIVED, SLAUGHTERED and PROCESSED are
-- states an animal does not come back from, and FLAGGED, STOLEN, DECEASED and
-- ARCHIVED must never reach a marketplace. Listing those is refused with a
-- message that says which, because "cannot be listed from its current state"
-- told a trader nothing they could act on.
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

    -- SOLD is here so a trader can sell on what they bought.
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
                             -- Distinguishes a resale from a first listing in
                             -- the trail, which is the whole point of allowing
                             -- it: a buyer can see the animal has changed
                             -- hands before.
                             'resale', current.status = 'SOLD'));

  return updated;
end;
$$;
