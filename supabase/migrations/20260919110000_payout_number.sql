-- ---------------------------------------------------------------------------
-- Payout number
-- ---------------------------------------------------------------------------
--
-- Where a seller wants their money sent. Kept separate from the sign-in phone
-- on purpose: the number somebody logs in with is not always the number that
-- holds their M-Pesa float, and a co-operative or a family often has one
-- handset for the app and another for the money.
--
-- Stored normalised to 2547XXXXXXXX so it never has to be guessed at later.
--
-- WHAT THIS DOES NOT DO YET. Nothing pays out automatically. The sandbox STK
-- push collects to the business shortcode, and moving money onward to a seller
-- needs Safaricom B2C, which needs a live paybill and their approval. Until
-- then this is the number the county pays by hand, and the screen says so
-- rather than implying an automatic transfer that does not exist.
-- ---------------------------------------------------------------------------

alter table profiles
  add column if not exists payout_phone text;

comment on column profiles.payout_phone is
  'Normalised 2547XXXXXXXX. Where sale proceeds are sent. Not used for sign-in.';

/**
 * Set your own payout number.
 *
 * A function rather than a column update so the number is normalised and
 * checked in one place. `mpesa_msisdn` already knows that 07xx, +2547xx, 2547xx
 * and 7xx all mean the same thing, and rejects anything that is not a Kenyan
 * mobile number.
 *
 * Your own only. There is no argument for whose profile to write, because an
 * argument is a thing that can be pointed at somebody else's payout details.
 */
create or replace function set_payout_phone(p_phone text)
returns profiles
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller  uuid := auth.uid();
  updated profiles;
begin
  if caller is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  update profiles
     set payout_phone = case
                          when p_phone is null or btrim(p_phone) = '' then null
                          else mpesa_msisdn(p_phone)
                        end
   where id = caller
  returning * into updated;

  if updated.id is null then
    raise exception 'No such profile' using errcode = 'P0002';
  end if;

  return updated;
end;
$$;

grant execute on function set_payout_phone(text) to authenticated;

-- ---------------------------------------------------------------------------
-- It is nobody else's business
-- ---------------------------------------------------------------------------
--
-- `public_profiles` is what other users see of each other. A payout number is
-- a bank detail; it does not belong there, and this asserts that it has not
-- drifted in.
-- ---------------------------------------------------------------------------

do $$
begin
  if exists (
    select 1 from information_schema.columns
     where table_schema = 'public'
       and table_name = 'public_profiles'
       and column_name = 'payout_phone'
  ) then
    raise exception 'payout_phone must not be exposed through public_profiles';
  end if;
end;
$$;
