-- ---------------------------------------------------------------------------
-- RLS and privilege tests: profiles
-- ---------------------------------------------------------------------------
--
-- These attempt FORBIDDEN operations and assert they fail. A policy that has
-- only ever been exercised by the happy path has not been tested at all.
--
-- Run against a local stack:
--   psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_profiles.sql
--
-- Any failure raises and aborts, so a non-zero exit means a real regression.
-- ---------------------------------------------------------------------------

\set ON_ERROR_STOP on
begin;

-- Helper: become a given authenticated user for subsequent statements.
create or replace function tests_login_as(uid uuid)
returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', uid::text, 'role', 'authenticated')::text,
    true
  );
end;
$$;

create or replace function tests_login_anon()
returns void language plpgsql as $$
begin
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '', true);
end;
$$;

create or replace function tests_reset()
returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
end;
$$;

-- ---------------------------------------------------------------------------
-- Fixtures
-- ---------------------------------------------------------------------------

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
values
  ('11111111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'farmer@test.ke',
   '{"role":"FARMER","full_name":"Test Farmer","phone":"+254712000001"}'::jsonb, now(), now()),

  ('22222222-2222-4222-8222-222222222222', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'trader@test.ke',
   '{"role":"TRADER","full_name":"Test Trader","phone":"+254712000002"}'::jsonb, now(), now()),

  -- The important one: a sign-up that ASKS for ADMIN.
  ('33333333-3333-4333-8333-333333333333', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'sneaky@test.ke',
   '{"role":"ADMIN","full_name":"Sneaky User","phone":"+254712000003"}'::jsonb, now(), now()),

  -- And a nonsense role.
  ('44444444-4444-4444-8444-444444444444', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'junk@test.ke',
   '{"role":"SUPERUSER","full_name":"Junk Role","phone":"+254712000004"}'::jsonb, now(), now());

-- A genuine administrator, provisioned the only way one can be: directly.
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
values ('99999999-9999-4999-8999-999999999999', '00000000-0000-0000-0000-000000000000',
        'authenticated', 'authenticated', 'admin@tanariver.go.ke',
        '{"role":"FARMER","full_name":"County Admin","phone":"+254712000009"}'::jsonb, now(), now());

update profiles set role = 'ADMIN'
where id = '99999999-9999-4999-8999-999999999999';

-- ---------------------------------------------------------------------------
-- 1. handle_new_user must refuse a self-assigned ADMIN role
-- ---------------------------------------------------------------------------

do $$
declare got user_role;
begin
  select role into got from profiles
  where id = '33333333-3333-4333-8333-333333333333';

  if got <> 'FARMER' then
    raise exception 'PRIVILEGE ESCALATION: sign-up claiming ADMIN produced role %', got;
  end if;
  raise notice 'PASS  sign-up claiming ADMIN was downgraded to FARMER';
end $$;

do $$
declare got user_role;
begin
  select role into got from profiles
  where id = '44444444-4444-4444-8444-444444444444';

  if got <> 'FARMER' then
    raise exception 'Unknown role should fall back to FARMER, got %', got;
  end if;
  raise notice 'PASS  unrecognised role fell back to FARMER';
end $$;

-- Roles that ARE selectable must survive intact.
do $$
declare got user_role;
begin
  select role into got from profiles where id = '22222222-2222-4222-8222-222222222222';
  if got <> 'TRADER' then
    raise exception 'TRADER sign-up should stay TRADER, got %', got;
  end if;
  raise notice 'PASS  TRADER sign-up preserved';
end $$;

-- ---------------------------------------------------------------------------
-- 2. A user cannot promote themselves
-- ---------------------------------------------------------------------------

do $$
begin
  perform tests_login_as('11111111-1111-4111-8111-111111111111');
  begin
    update profiles set role = 'ADMIN' where id = '11111111-1111-4111-8111-111111111111';
    perform tests_reset();
    raise exception 'PRIVILEGE ESCALATION: farmer promoted themselves to ADMIN';
  exception
    when insufficient_privilege then
      perform tests_reset();
      raise notice 'PASS  self-promotion to ADMIN was refused';
  end;
end $$;

do $$
begin
  perform tests_login_as('11111111-1111-4111-8111-111111111111');
  begin
    update profiles set verification_status = 'VERIFIED'
    where id = '11111111-1111-4111-8111-111111111111';
    perform tests_reset();
    raise exception 'PRIVILEGE ESCALATION: user verified their own account';
  exception
    when insufficient_privilege then
      perform tests_reset();
      raise notice 'PASS  self-verification was refused';
  end;
end $$;

do $$
begin
  perform tests_login_as('11111111-1111-4111-8111-111111111111');
  begin
    update profiles set completed_transactions = 9999
    where id = '11111111-1111-4111-8111-111111111111';
    perform tests_reset();
    raise exception 'Reputation was self-reported';
  exception
    when insufficient_privilege then
      perform tests_reset();
      raise notice 'PASS  self-reported reputation was refused';
  end;
end $$;

-- ---------------------------------------------------------------------------
-- 3. A user cannot edit someone else's profile
-- ---------------------------------------------------------------------------

do $$
declare changed integer;
begin
  perform tests_login_as('22222222-2222-4222-8222-222222222222');
  update profiles set full_name = 'Hijacked'
  where id = '11111111-1111-4111-8111-111111111111';
  get diagnostics changed = row_count;
  perform tests_reset();

  if changed <> 0 then
    raise exception 'RLS BREACH: trader edited a farmer profile (% rows)', changed;
  end if;
  raise notice 'PASS  cross-user profile edit affected no rows';
end $$;

-- ---------------------------------------------------------------------------
-- 4. An administrator CAN change a role
-- ---------------------------------------------------------------------------

do $$
declare got user_role;
begin
  perform tests_login_as('99999999-9999-4999-8999-999999999999');
  update profiles set role = 'VET_OFFICER'
  where id = '44444444-4444-4444-8444-444444444444';
  perform tests_reset();

  select role into got from profiles where id = '44444444-4444-4444-8444-444444444444';
  if got <> 'VET_OFFICER' then
    raise exception 'Administrator could not change a role, got %', got;
  end if;
  raise notice 'PASS  administrator changed a role';
end $$;

-- ---------------------------------------------------------------------------
-- 5. National ID is invisible to everyone but its owner and an admin
-- ---------------------------------------------------------------------------

insert into farmer_profiles (profile_id, national_id, declared_herd_size)
values ('11111111-1111-4111-8111-111111111111', '12345678', 30);

do $$
declare visible integer;
begin
  perform tests_login_as('22222222-2222-4222-8222-222222222222');
  select count(*) into visible from farmer_profiles
  where profile_id = '11111111-1111-4111-8111-111111111111';
  perform tests_reset();

  if visible <> 0 then
    raise exception 'PRIVACY BREACH: trader can read a farmer national ID';
  end if;
  raise notice 'PASS  national ID hidden from another user';
end $$;

do $$
declare visible integer;
begin
  perform tests_login_as('11111111-1111-4111-8111-111111111111');
  select count(*) into visible from farmer_profiles
  where profile_id = '11111111-1111-4111-8111-111111111111';
  perform tests_reset();

  if visible <> 1 then
    raise exception 'Owner cannot read their own farmer profile';
  end if;
  raise notice 'PASS  owner can read their own national ID';
end $$;

do $$
declare visible integer;
begin
  perform tests_login_as('99999999-9999-4999-8999-999999999999');
  select count(*) into visible from farmer_profiles
  where profile_id = '11111111-1111-4111-8111-111111111111';
  perform tests_reset();

  if visible <> 1 then
    raise exception 'Administrator cannot read a farmer profile';
  end if;
  raise notice 'PASS  administrator can read a national ID';
end $$;

-- ---------------------------------------------------------------------------
-- 6. public_profiles must not expose contact details
-- ---------------------------------------------------------------------------

do $$
declare leaked text;
begin
  select string_agg(column_name, ', ') into leaked
  from information_schema.columns
  where table_name = 'public_profiles'
    and column_name in ('phone', 'email', 'location_id', 'full_name');

  if leaked is not null then
    raise exception 'PRIVACY BREACH: public_profiles exposes %', leaked;
  end if;
  raise notice 'PASS  public_profiles carries no contact detail';
end $$;

do $$
declare shown text;
begin
  select display_name into shown from public_profiles
  where id = '11111111-1111-4111-8111-111111111111';

  if shown <> 'T. Farmer' then
    raise exception 'Name masking wrong: expected "T. Farmer", got "%"', shown;
  end if;
  raise notice 'PASS  display name is masked (%)', shown;
end $$;

-- The view must NOT be security definer. A definer view bypasses row level
-- security on profiles, so it would keep serving rows that a future, tighter
-- policy was written to withhold.
do $$
declare opts text[];
begin
  select c.reloptions into opts
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname = 'public_profiles';

  -- Postgres normalises the stored value, so match on either spelling rather
  -- than assuming one. An absent option means definer rights, which is the
  -- case this test exists to catch.
  if not exists (
    select 1 from unnest(coalesce(opts, '{}')) as o
    where o ~* '^security_invoker=(on|true)$'
  ) then
    raise exception
      'public_profiles is not security_invoker; it would bypass RLS on profiles. options=%',
      coalesce(opts, '{}');
  end if;
  raise notice 'PASS  public_profiles runs with security_invoker (inherits RLS)';
end $$;

-- An authenticated caller must still be able to read it, or the fix broke it.
do $$
declare visible integer;
begin
  perform tests_login_as('22222222-2222-4222-8222-222222222222');
  select count(*) into visible from public_profiles;
  perform tests_reset();

  if visible = 0 then
    raise exception 'public_profiles returned nothing to an authenticated user';
  end if;
  raise notice 'PASS  authenticated caller can read public_profiles (% rows)', visible;
end $$;

-- ---------------------------------------------------------------------------
-- 7. Anonymous callers get nothing
-- ---------------------------------------------------------------------------

do $$
declare visible integer;
begin
  perform tests_login_anon();
  select count(*) into visible from profiles;
  perform tests_reset();

  if visible <> 0 then
    raise exception 'RLS BREACH: anonymous read returned % profile rows', visible;
  end if;
  raise notice 'PASS  anonymous caller sees no profiles';
end $$;

do $$
declare visible integer;
begin
  perform tests_login_anon();
  select count(*) into visible from species;
  perform tests_reset();

  if visible <> 0 then
    raise exception 'RLS BREACH: anonymous read returned % species rows', visible;
  end if;
  raise notice 'PASS  anonymous caller sees no reference data';
end $$;

-- ---------------------------------------------------------------------------
-- 8. Nobody can delete a profile
-- ---------------------------------------------------------------------------
--
-- Deleting an account would orphan every transaction and trace event it took
-- part in. There is no DELETE policy at all, so even an administrator's
-- delete must affect zero rows.

do $$
declare removed integer;
begin
  perform tests_login_as('99999999-9999-4999-8999-999999999999');
  delete from profiles where id = '22222222-2222-4222-8222-222222222222';
  get diagnostics removed = row_count;
  perform tests_reset();

  if removed <> 0 then
    raise exception 'TRACEABILITY BREACH: a profile was deleted (% rows)', removed;
  end if;
  raise notice 'PASS  profile deletion affected no rows, even for an admin';
end $$;

rollback;
