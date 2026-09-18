-- ---------------------------------------------------------------------------
-- offer_rows carries the author too
-- ---------------------------------------------------------------------------
--
-- The screens read offers through `offer_rows`, and they need to know who
-- wrote each one to decide whose turn it is. They were inferring it from the
-- status, which is the same guess the backend has just stopped making: it is
-- right for a live offer and wrong for a superseded one, so a finished
-- negotiation rendered with every round attributed to the buyer.
-- ---------------------------------------------------------------------------

-- Dropped and recreated rather than replaced: CREATE OR REPLACE VIEW can add
-- a column at the end but cannot insert one in the middle, and author_id
-- belongs next to the parties it refers to.
drop view if exists offer_rows;

create view offer_rows
with (security_invoker = on)
as
select
  o.id,
  o.animal_id,
  a.code            as animal_code,
  s.key             as species_key,
  o.buyer_id,
  buyer.full_name   as buyer_name,
  o.seller_id,
  seller.full_name  as seller_name,
  o.amount,
  o.message,
  o.status,
  o.parent_offer_id,
  o.created_by      as author_id,
  o.responded_at,
  o.created_at
from offers o
join animals a on a.id = o.animal_id
join species s on s.id = a.species_id
left join profiles buyer  on buyer.id  = o.buyer_id
left join profiles seller on seller.id = o.seller_id;

grant select on offer_rows to authenticated;
