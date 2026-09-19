-- ---------------------------------------------------------------------------
-- Only a farmer sells livestock
-- ---------------------------------------------------------------------------
--
-- Reverses the resale rule added earlier. That change let any owner re-list an
-- animal, which closed a dead end for traders but opened a worse one: a
-- processor could buy livestock and sell it on again, and an animal could pass
-- between a trader and a processor indefinitely without ever reaching anybody
-- who does anything with it.
--
-- The county's decision is that a sale by a farmer is the end of the line:
--
--   farmer -> trader      done
--   farmer -> processor   done, and the processor slaughters it
--
-- No trading between traders and processors in either direction. A processor
-- buys to slaughter, not to deal, and the alternative -- a butchery role that
-- buys meat rather than livestock -- is not being added.
--
-- So listing is now the farmer's act alone, and only from an animal that has
-- not been sold. The SOLD state drops out of the allowed list it was added to,
-- and the role is checked directly rather than inferred from ownership.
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

    -- The rule this migration exists for. A trader or a processor who has
    -- bought an animal is the end of its journey through the marketplace.
    if caller_role is distinct from 'FARMER' then
      raise exception 'Only a farmer can put livestock on the marketplace'
        using errcode = '42501';
    end if;

    if current.verification_status <> 'VERIFIED' then
      raise exception 'This animal must be verified by a veterinary officer before it can be listed'
        using errcode = '42501';
    end if;

    if current.status not in ('REGISTERED', 'VERIFIED') then
      case current.status
        when 'AVAILABLE_FOR_SALE' then
          raise exception 'This animal is already on the marketplace' using errcode = '42501';
        when 'OFFER_PENDING' then
          raise exception 'This animal already has an offer on it' using errcode = '42501';
        when 'SOLD' then
          raise exception 'This animal has been sold. A sale is final.'
            using errcode = '42501';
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
          jsonb_build_object('asking_price', p_asking_price));

  return updated;
end;
$$;
