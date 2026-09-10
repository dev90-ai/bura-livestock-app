-- ---------------------------------------------------------------------------
-- Profiles and the role model
-- ---------------------------------------------------------------------------
--
-- The governing rule of this file: a caller's role is READ FROM THIS TABLE by
-- a SECURITY DEFINER helper. It is never taken from a JWT claim, a request
-- body, or anything else the client can influence after sign-up.
--
-- There is exactly one moment a client gets to state a role -- the sign-up
-- metadata -- and handle_new_user() validates it there and never again.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------

create table profiles (
  id                     uuid primary key references auth.users (id) on delete cascade,
  role                   user_role not null,
  full_name              text not null check (length(trim(full_name)) >= 3),
  -- E.164 Kenyan mobile. Phone is the primary identifier here: many farmers
  -- have no email address.
  phone                  text not null unique check (phone ~ '^\+254[17]\d{8}$'),
  email                  text unique,
  avatar_url             text,

  account_status         account_status not null default 'ACTIVE',
  verification_status    verification_status not null default 'UNVERIFIED',
  phone_verified_at      timestamptz,
  email_verified_at      timestamptz,

  preferred_language     app_language not null default 'en',
  location_id            uuid references locations (id) on delete set null,

  average_rating         numeric(2,1) check (average_rating between 1.0 and 5.0),
  completed_transactions integer not null default 0 check (completed_transactions >= 0),

  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

create index profiles_role_idx on profiles (role);
create index profiles_location_id_idx on profiles (location_id);
create index profiles_account_status_idx on profiles (account_status);

create trigger profiles_updated_at
  before update on profiles
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- Role-specific profiles
-- ---------------------------------------------------------------------------

create table farmer_profiles (
  profile_id         uuid primary key references profiles (id) on delete cascade,
  -- Kenyan national ID: 7 or 8 digits. Visible only to its owner and to an
  -- administrator, never through a scan or to a counterparty.
  national_id        text not null check (national_id ~ '^\d{7,8}$'),
  homestead_lat      double precision,
  homestead_lng      double precision,
  homestead_accuracy double precision,
  primary_species_id uuid references species (id) on delete set null,
  declared_herd_size integer check (declared_herd_size >= 0),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create trigger farmer_profiles_updated_at
  before update on farmer_profiles
  for each row execute function set_updated_at();

create table business_profiles (
  profile_id                uuid primary key references profiles (id) on delete cascade,
  business_name             text not null,
  licence_number            text not null,
  kra_pin                   text not null check (kra_pin ~ '^[A-Z]\d{9}[A-Z]$'),
  business_type             business_type not null,
  location_id               uuid references locations (id) on delete set null,
  facility_address          text,
  -- Ceiling on offers while unverified. NULL once the county approves them.
  unverified_offer_ceiling  integer check (unverified_offer_ceiling > 0),
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);

create trigger business_profiles_updated_at
  before update on business_profiles
  for each row execute function set_updated_at();

create table vet_profiles (
  profile_id              uuid primary key references profiles (id) on delete cascade,
  -- Kenya Veterinary Board registration. This is what makes an inspection
  -- legally meaningful, so the county verifies it before the officer can
  -- clear any animal.
  registration_number     text not null unique,
  practice_licence_number text,
  inspections_completed   integer not null default 0 check (inspections_completed >= 0),
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

create trigger vet_profiles_updated_at
  before update on vet_profiles
  for each row execute function set_updated_at();

-- Wards a veterinary officer is authorised to inspect in.
create table vet_assigned_locations (
  profile_id  uuid not null references vet_profiles (profile_id) on delete cascade,
  location_id uuid not null references locations (id) on delete cascade,
  primary key (profile_id, location_id)
);

-- ---------------------------------------------------------------------------
-- user_documents
-- ---------------------------------------------------------------------------

create table user_documents (
  id               uuid primary key default gen_random_uuid(),
  profile_id       uuid not null references profiles (id) on delete cascade,
  document_type    document_type not null,
  -- Storage object path, not a public URL. Served to permitted viewers as a
  -- short-lived signed URL; the bucket itself stays private.
  storage_path     text not null,
  status           verification_status not null default 'PENDING',
  reviewed_by      uuid references profiles (id) on delete set null,
  reviewed_at      timestamptz,
  rejection_reason text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index user_documents_profile_id_idx on user_documents (profile_id);
create index user_documents_status_idx on user_documents (status);

create trigger user_documents_updated_at
  before update on user_documents
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- Role helpers
-- ---------------------------------------------------------------------------
--
-- SECURITY DEFINER so they can read `profiles` regardless of the caller's own
-- policies -- otherwise every policy that needs the caller's role would
-- recurse into the policy it is currently evaluating.
--
-- `search_path` is pinned on each: a SECURITY DEFINER function with a caller-
-- controlled search_path is a privilege-escalation hole.

create or replace function auth_role()
returns user_role
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select role from profiles where id = auth.uid();
$$;

create or replace function is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from profiles
    where id = auth.uid()
      and role = 'ADMIN'
      and account_status = 'ACTIVE'
  );
$$;

create or replace function is_vet_officer()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from profiles
    where id = auth.uid()
      and role = 'VET_OFFICER'
      and account_status = 'ACTIVE'
  );
$$;

-- An account that is suspended or deactivated keeps its rows but loses the
-- ability to act. Checked by every write policy.
create or replace function is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from profiles
    where id = auth.uid() and account_status = 'ACTIVE'
  );
$$;

-- Mask a name for display to a third party: "Ahmed Hassan" -> "A. Hassan".
-- Used by the scan and public-trace paths, where the previous owner must be
-- identifiable enough to be meaningful but not enough to be contacted.
create or replace function masked_name(full_name text)
returns text
language sql
immutable
as $$
  select case
    when full_name is null or position(' ' in trim(full_name)) = 0
      then coalesce(full_name, '')
    else left(trim(full_name), 1) || '. ' ||
         substring(trim(full_name) from position(' ' in trim(full_name)) + 1)
  end;
$$;

-- ---------------------------------------------------------------------------
-- New user -> profile
-- ---------------------------------------------------------------------------
--
-- The only place a client-supplied role is ever read.
--
-- ADMIN is rejected outright: those accounts are provisioned internally by an
-- existing administrator, so a crafted sign-up naming ADMIN must not be able
-- to create one. Anything unrecognised falls back to FARMER, the least
-- privileged role.

create or replace function handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  requested text := new.raw_user_meta_data ->> 'role';
  resolved  user_role;
begin
  resolved := case requested
    when 'FARMER'      then 'FARMER'::user_role
    when 'TRADER'      then 'TRADER'::user_role
    when 'VET_OFFICER' then 'VET_OFFICER'::user_role
    when 'PROCESSOR'   then 'PROCESSOR'::user_role
    -- 'ADMIN' and anything unknown land here on purpose.
    else 'FARMER'::user_role
  end;

  insert into profiles (
    id, role, full_name, phone, email,
    preferred_language, phone_verified_at, email_verified_at
  )
  values (
    new.id,
    resolved,
    coalesce(new.raw_user_meta_data ->> 'full_name', 'Unnamed user'),
    coalesce(new.raw_user_meta_data ->> 'phone', new.phone, ''),
    new.email,
    coalesce((new.raw_user_meta_data ->> 'preferred_language')::app_language, 'en'),
    case when new.phone_confirmed_at is not null then new.phone_confirmed_at end,
    case when new.email_confirmed_at is not null then new.email_confirmed_at end
  );

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- ---------------------------------------------------------------------------
-- Role is immutable to its owner
-- ---------------------------------------------------------------------------
--
-- An UPDATE policy can restrict which ROWS a user may touch, but not which
-- COLUMNS. Without this trigger a farmer could update their own profile row
-- and set role = 'ADMIN'. Privileged columns are therefore pinned here and
-- may only change when an administrator is making the change.

create or replace function guard_profile_privileged_columns()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  -- Trusted server contexts pass straight through: migrations, seed scripts
  -- and Edge Functions using the service-role key. Those already bypass RLS by
  -- design and are the legitimate way privileged columns get maintained.
  --
  -- Only end-user sessions -- `authenticated` and `anon` -- are constrained,
  -- which is precisely where an escalation attempt would come from.
  if coalesce(current_setting('role', true), 'none') not in ('authenticated', 'anon') then
    return new;
  end if;

  if is_admin() then
    return new;
  end if;

  if new.role is distinct from old.role then
    raise exception 'Role can only be changed by an administrator'
      using errcode = '42501';
  end if;

  if new.account_status is distinct from old.account_status then
    raise exception 'Account status can only be changed by an administrator'
      using errcode = '42501';
  end if;

  if new.verification_status is distinct from old.verification_status then
    raise exception 'Verification status can only be changed by an administrator'
      using errcode = '42501';
  end if;

  -- Reputation is computed from completed transactions, never self-reported.
  if new.average_rating is distinct from old.average_rating
     or new.completed_transactions is distinct from old.completed_transactions then
    raise exception 'Reputation fields are maintained by the system'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger profiles_guard_privileged_columns
  before update on profiles
  for each row execute function guard_profile_privileged_columns();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table profiles              enable row level security;
alter table farmer_profiles       enable row level security;
alter table business_profiles     enable row level security;
alter table vet_profiles          enable row level security;
alter table vet_assigned_locations enable row level security;
alter table user_documents        enable row level security;

-- profiles ------------------------------------------------------------------
--
-- Every authenticated user may SELECT any profile row. That is deliberate and
-- safe only because the sensitive columns are not on this table: the national
-- ID lives on farmer_profiles and the KRA PIN on business_profiles, both of
-- which are owner-or-admin only.
--
-- The phone number IS on this table, so counterparties must be served through
-- the public_profiles view below rather than by querying profiles directly.

create policy "profiles: readable by authenticated"
  on profiles for select
  to authenticated
  using (true);

create policy "profiles: owner updates own"
  on profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy "profiles: admin updates any"
  on profiles for update
  to authenticated
  using (is_admin())
  with check (is_admin());

-- No INSERT policy: rows are created solely by handle_new_user().
-- No DELETE policy anywhere: an account is referenced by every transaction and
-- trace event it took part in, so deletion would break traceability. Accounts
-- are suspended or deactivated instead.

-- farmer_profiles -----------------------------------------------------------

create policy "farmer_profiles: owner or admin reads"
  on farmer_profiles for select
  to authenticated
  using (profile_id = auth.uid() or is_admin());

create policy "farmer_profiles: owner inserts own"
  on farmer_profiles for insert
  to authenticated
  with check (profile_id = auth.uid() and is_active_user());

create policy "farmer_profiles: owner updates own"
  on farmer_profiles for update
  to authenticated
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid());

-- business_profiles ---------------------------------------------------------

create policy "business_profiles: owner or admin reads"
  on business_profiles for select
  to authenticated
  using (profile_id = auth.uid() or is_admin());

create policy "business_profiles: owner inserts own"
  on business_profiles for insert
  to authenticated
  with check (profile_id = auth.uid() and is_active_user());

create policy "business_profiles: owner updates own"
  on business_profiles for update
  to authenticated
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid());

-- vet_profiles --------------------------------------------------------------
--
-- Readable by everyone: a farmer being asked to accept an inspection should be
-- able to confirm the officer's registration number. It carries no personal
-- contact detail.

create policy "vet_profiles: readable by authenticated"
  on vet_profiles for select
  to authenticated
  using (true);

create policy "vet_profiles: owner inserts own"
  on vet_profiles for insert
  to authenticated
  with check (profile_id = auth.uid() and is_active_user());

create policy "vet_profiles: owner updates own"
  on vet_profiles for update
  to authenticated
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid());

create policy "vet_assigned_locations: readable by authenticated"
  on vet_assigned_locations for select
  to authenticated
  using (true);

create policy "vet_assigned_locations: admin manages"
  on vet_assigned_locations for all
  to authenticated
  using (is_admin())
  with check (is_admin());

-- user_documents ------------------------------------------------------------

create policy "user_documents: owner or admin reads"
  on user_documents for select
  to authenticated
  using (profile_id = auth.uid() or is_admin());

create policy "user_documents: owner uploads own"
  on user_documents for insert
  to authenticated
  with check (profile_id = auth.uid() and is_active_user());

-- Only an administrator reviews. The owner cannot approve their own documents.
create policy "user_documents: admin reviews"
  on user_documents for update
  to authenticated
  using (is_admin())
  with check (is_admin());

-- ---------------------------------------------------------------------------
-- public_profiles
-- ---------------------------------------------------------------------------
--
-- What a counterparty is allowed to see. The phone number and email are absent
-- BY SHAPE rather than by a filter someone might forget to apply, and the name
-- is masked.
--
-- security_invoker = off so the view reads through its own definer rights; the
-- underlying select policy already permits authenticated reads, and this
-- guarantees the column list is the whole story.

create view public_profiles
with (security_invoker = off)
as
select
  p.id,
  p.role,
  masked_name(p.full_name)              as display_name,
  p.avatar_url,
  p.verification_status,
  p.average_rating,
  p.completed_transactions,
  p.created_at                          as member_since,
  (select ward from location_path(p.location_id)) as ward_name
from profiles p
where p.account_status <> 'DEACTIVATED';

grant select on public_profiles to authenticated;

comment on view public_profiles is
  'Counterparty-safe projection of profiles. Phone, email and location id are '
  'omitted by construction, and the display name is masked. Serve this to '
  'anyone who is not the owner or an administrator.';
