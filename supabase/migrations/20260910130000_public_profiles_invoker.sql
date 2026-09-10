-- ---------------------------------------------------------------------------
-- public_profiles: switch to SECURITY INVOKER
-- ---------------------------------------------------------------------------
--
-- The original definition used `security_invoker = off`, on the reasoning that
-- definer rights would "guarantee the column list is the whole story". That
-- reasoning was wrong: a view's projection limits columns either way, so
-- definer rights bought nothing there.
--
-- What they DID buy was a bypass of row level security on `profiles`. That is
-- harmless only while `profiles` happens to allow any authenticated read. The
-- moment that policy is tightened -- restricting deactivated accounts, or
-- limiting a role to its own ward -- the view would silently keep serving the
-- rows the new policy was written to withhold. A security control that stops
-- applying when someone strengthens a neighbouring control is a trap.
--
-- With invoker rights the view inherits whatever policy `profiles` carries at
-- the time of the query, now and after any future change. Behaviour for
-- legitimate callers is unchanged, because the authenticated SELECT policy on
-- `profiles` already permits exactly these reads.
-- ---------------------------------------------------------------------------

drop view if exists public_profiles;

create view public_profiles
with (security_invoker = on)
as
select
  p.id,
  p.role,
  masked_name(p.full_name)                        as display_name,
  p.avatar_url,
  p.verification_status,
  p.average_rating,
  p.completed_transactions,
  p.created_at                                    as member_since,
  (select ward from location_path(p.location_id)) as ward_name
from profiles p
where p.account_status <> 'DEACTIVATED';

-- Authenticated callers only. `anon` is revoked explicitly rather than merely
-- left ungranted, so a later blanket grant cannot quietly open it up.
revoke all on public_profiles from anon;
grant select on public_profiles to authenticated;

comment on view public_profiles is
  'Counterparty-safe projection of profiles. Phone, email and location id are '
  'omitted by construction and the display name is masked. Runs with '
  'security_invoker = on, so it inherits row level security from profiles '
  'rather than bypassing it.';
