-- ---------------------------------------------------------------------------
-- Correction: a payout number does not belong on `profiles`
-- ---------------------------------------------------------------------------
--
-- The profiles table carries this policy, and the comment above it explains
-- exactly why it is safe:
--
--   create policy "profiles: readable by authenticated"
--     on profiles for select to authenticated using (true);
--
--   "Every authenticated user may SELECT any profile row. That is deliberate
--    and safe only because the sensitive columns are not on this table."
--
-- The previous migration then put a payout number on it. Any signed-in user
-- could read anybody's, which the test caught immediately.
--
-- Worse, that migration asserted the number was private and checked the wrong
-- thing: it guarded `public_profiles` and never looked at the base table the
-- view is built from. A check that cannot fail is not a check.
--
-- Sensitive columns live on their own table here — the national ID on
-- farmer_profiles, the KRA PIN on business_profiles — so the payout number
-- follows the same rule instead of being an exception to it.
-- ---------------------------------------------------------------------------

create table if not exists payout_details (
  profile_id uuid primary key references profiles (id) on delete cascade,
  -- Normalised 2547XXXXXXXX. Not the sign-in number: the handset somebody logs
  -- in with is often not the one holding the M-Pesa float.
  phone      text not null,
  updated_at timestamptz not null default now()
);

alter table payout_details enable row level security;

-- Carry across anything the short-lived column collected.
insert into payout_details (profile_id, phone)
select id, payout_phone
  from profiles
 where payout_phone is not null
on conflict (profile_id) do update set phone = excluded.phone;

alter table profiles drop column if exists payout_phone;

create trigger payout_details_updated_at
  before update on payout_details
  for each row execute function set_updated_at();

create policy "payout_details: owner reads own"
  on payout_details for select
  to authenticated
  using (profile_id = (select auth.uid()));

-- The county pays these out by hand, so the office has to be able to read them.
create policy "payout_details: admin reads all"
  on payout_details for select
  to authenticated
  using (is_admin());

-- No write policy: set_payout_phone() below is the only way in, and it writes
-- the caller's own row and nobody else's.

-- Returns the normalised number now rather than the whole profile row, so the
-- signature changes and the old one has to go first.
drop function if exists set_payout_phone(text);

create function set_payout_phone(p_phone text)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller     uuid := auth.uid();
  normalised text;
begin
  if caller is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  if p_phone is null or btrim(p_phone) = '' then
    delete from payout_details where profile_id = caller;
    return null;
  end if;

  normalised := mpesa_msisdn(p_phone);

  insert into payout_details (profile_id, phone)
  values (caller, normalised)
  on conflict (profile_id) do update
    set phone = excluded.phone, updated_at = now();

  return normalised;
end;
$$;

grant execute on function set_payout_phone(text) to authenticated;

-- ---------------------------------------------------------------------------
-- A check that can actually fail
-- ---------------------------------------------------------------------------
--
-- The previous attempt looked at `public_profiles`, where the column had never
-- been. This looks at the table a signed-in user can read every row of.
-- ---------------------------------------------------------------------------

do $$
begin
  if exists (
    select 1 from information_schema.columns
     where table_schema = 'public'
       and table_name = 'profiles'
       and column_name = 'payout_phone'
  ) then
    raise exception 'payout_phone is still on profiles, which every user can read';
  end if;
end;
$$;
