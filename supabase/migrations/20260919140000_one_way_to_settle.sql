-- ---------------------------------------------------------------------------
-- One function settles a payment, whichever way the money came
-- ---------------------------------------------------------------------------
--
-- There were two. `confirm_payment` was written for cash on collection, and
-- `mark_transaction_paid` was added later so the M-Pesa route could settle a
-- sale the same way. Both moved a transaction to PAYMENT_CONFIRMED, wrote a
-- trail entry and sent notifications — and they had already drifted:
--
--   M-Pesa route:  seller gets PAYMENT_RECEIVED, buyer gets PAYMENT_CONFIRMED
--   Cash route:    buyer gets PAYMENT_CONFIRMED, seller gets nothing
--
-- So whether a seller saw the sale appear in their bell depended on how the
-- buyer happened to pay, which is not a distinction anybody meant to make. A
-- test watching the inbox caught it.
--
-- The cash route now calls the same function. Settling a sale is one act with
-- one implementation, and the only difference between the routes is who
-- attests to the money: the seller for cash, Safaricom for M-Pesa.
--
-- A seller receiving "payment received" moments after saying they were paid is
-- a receipt, not noise. It is also what makes the inbox a complete record of
-- the sale rather than one with a hole in it for half of them.
-- ---------------------------------------------------------------------------

create or replace function confirm_payment(p_transaction_id uuid)
returns transactions
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller  uuid := auth.uid();
  current transactions;
begin
  if caller is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  select * into current from transactions where id = p_transaction_id;
  if current.id is null then
    raise exception 'No such transaction' using errcode = 'P0002';
  end if;

  -- Cash on collection: the platform cannot observe the money, so only the
  -- seller can say it arrived. Deliberately not the buyer's to declare — a
  -- buyer able to do that could take an animal for nothing.
  if current.seller_id <> caller then
    raise exception 'Only the seller can confirm payment' using errcode = '42501';
  end if;

  if current.status <> 'OFFER_ACCEPTED' then
    raise exception 'This sale is not awaiting payment' using errcode = '42501';
  end if;

  update transactions
     set payment_method = 'CASH_ON_COLLECTION',
         payment_status = 'RELEASED'
   where id = p_transaction_id;

  return mark_transaction_paid(
    p_transaction_id,
    caller,
    jsonb_build_object('method', 'CASH_ON_COLLECTION'));
end;
$$;

grant execute on function confirm_payment(uuid) to authenticated;
