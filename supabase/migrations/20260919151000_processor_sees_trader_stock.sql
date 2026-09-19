-- ---------------------------------------------------------------------------
-- A processing facility sees the stock it can buy, and no other
-- ---------------------------------------------------------------------------
--
-- Refusing the offer was half the job. A listed animal was readable by every
-- signed-in user, so an abattoir still saw every farm listing in the county
-- with the farmer's asking price against it.
--
-- That is the half that actually breaks the trade. A trader buys a goat at
-- 50,000 and offers it on at 80,000; if the abattoir has been watching the same
-- animal sit on the market at 60,000, the trader is negotiating with their own
-- purchase price on the table. The margin is the reason the role exists.
--
-- So an abattoir sees trader stock. Farm listings are between farmers and the
-- traders who buy from them.
--
-- Everyone else is unchanged: a farmer still sees the market they sell into, a
-- veterinary officer and the county office still see everything.
-- ---------------------------------------------------------------------------

drop policy if exists "animals: listed animals are readable" on animals;

create policy "animals: listed animals are readable"
  on animals for select
  to authenticated
  using (
    status in ('AVAILABLE_FOR_SALE', 'OFFER_PENDING')
    and (
      -- A processing facility buys from traders, so that is what it sees.
      auth_role() is distinct from 'PROCESSOR'
      or exists (
        select 1 from profiles o
         where o.id = animals.owner_id
           and o.role = 'TRADER'
      )
    )
  );
