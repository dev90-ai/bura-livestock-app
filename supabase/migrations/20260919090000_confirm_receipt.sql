-- ---------------------------------------------------------------------------
-- Handover takes two: the seller gives, the buyer confirms
-- ---------------------------------------------------------------------------
--
-- `transfer_ownership` moved the animal AND closed the sale in one step, on
-- the seller's word alone. A seller could mark an animal handed over without
-- handing anything over, and the buyer owned livestock they had never seen
-- with no way to say so.
--
-- The transaction vocabulary already had the two states this needs and nothing
-- used them:
--
--   OWNERSHIP_TRANSFERRED  the seller has released it
--   COMPLETED              the buyer has it
--
-- So the seller's act now stops at OWNERSHIP_TRANSFERRED, and the buyer closes
-- the sale by confirming receipt. Ownership still moves at handover, because
-- the animal is the buyer's property from the moment it is released -- what is
-- outstanding is the acknowledgement, not the title.
--
-- A consequence worth stating: the sale stays live until the buyer confirms,
-- so `has_live_sale` remains true and the animal cannot be re-listed or
-- offered on. A trader cannot sell on an animal they have not confirmed
-- receiving, which is the right way round.
-- ---------------------------------------------------------------------------

create or replace function transfer_ownership(p_transaction_id uuid)
returns transactions
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller  uuid := auth.uid();
  current transactions;
  target  animals;
begin
  if caller is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  select * into current from transactions where id = p_transaction_id;
  if current.id is null then
    raise exception 'No such transaction' using errcode = 'P0002';
  end if;

  if current.seller_id <> caller then
    raise exception 'Only the seller can hand over the animal' using errcode = '42501';
  end if;

  if current.status <> 'PAYMENT_CONFIRMED' then
    raise exception 'Payment must be confirmed before the animal changes hands'
      using errcode = '42501';
  end if;

  update animals
     set owner_id = current.buyer_id,
         status = 'SOLD',
         asking_price = null
   where id = current.animal_id
  returning * into target;

  -- Stops here. The buyer closes it.
  update transactions
     set status = 'OWNERSHIP_TRANSFERRED',
         transferred_at = now()
   where id = p_transaction_id
  returning * into current;

  insert into traceability_events (animal_id, event_type, actor_id, location_id, detail)
  values (current.animal_id, 'OWNERSHIP_TRANSFERRED', caller, target.location_id,
          jsonb_build_object('from', current.seller_id, 'to', current.buyer_id,
                             'amount', current.agreed_price));

  insert into notifications (profile_id, notification_type, category, title_key, body_key, params, deep_link)
  values (current.buyer_id, 'OWNERSHIP_TRANSFERRED', 'TRADING',
          'notification.OWNERSHIP_TRANSFERRED.title', 'notification.OWNERSHIP_TRANSFERRED.body',
          jsonb_build_object('code', target.code),
          '/animal/' || target.code);

  return current;
end;
$$;

/**
 * The buyer confirms the animal reached them.
 *
 * Deliberately the buyer's act and nobody else's: the whole point is that it
 * is not the seller's word. It closes the sale, which is what frees the animal
 * to be listed again -- so an animal cannot be sold on by someone who has not
 * acknowledged receiving it.
 */
create or replace function confirm_receipt(p_transaction_id uuid)
returns transactions
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller  uuid := auth.uid();
  current transactions;
  target  animals;
begin
  if caller is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  select * into current from transactions where id = p_transaction_id;
  if current.id is null then
    raise exception 'No such transaction' using errcode = 'P0002';
  end if;

  if current.buyer_id <> caller then
    raise exception 'Only the buyer can confirm they received the animal'
      using errcode = '42501';
  end if;

  if current.status = 'COMPLETED' then
    return current;
  end if;

  if current.status <> 'OWNERSHIP_TRANSFERRED' then
    raise exception 'The seller has not handed this animal over yet' using errcode = '42501';
  end if;

  update transactions
     set status = 'COMPLETED',
         completed_at = now()
   where id = p_transaction_id
  returning * into current;

  select * into target from animals where id = current.animal_id;

  insert into traceability_events (animal_id, event_type, actor_id, location_id, detail)
  values (current.animal_id, 'RECEIVED_AT_FACILITY', caller, target.location_id,
          jsonb_build_object('confirmed_by', caller, 'amount', current.agreed_price));

  insert into notifications (profile_id, notification_type, category, title_key, body_key, params, deep_link)
  values (current.seller_id, 'OWNERSHIP_TRANSFERRED', 'TRADING',
          'notification.RECEIPT_CONFIRMED.title', 'notification.RECEIPT_CONFIRMED.body',
          jsonb_build_object('code', target.code),
          '/animal/' || target.code);

  return current;
end;
$$;

grant execute on function confirm_receipt(uuid) to authenticated;
