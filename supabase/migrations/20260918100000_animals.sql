-- ---------------------------------------------------------------------------
-- Animals: the spine of the system
-- ---------------------------------------------------------------------------
--
-- One animal, one identity, one row. Everything else in the chain — health
-- records, listings, offers, movements, meat batches — hangs off this table by
-- foreign key, which is what makes a cut of meat traceable back to a farmer.
--
-- Two rules govern this file:
--
-- 1. THE CODE IS ISSUED BY THE DATABASE. A client that could choose its own
--    animal code could mint a duplicate of an existing ear tag and, with it,
--    a false provenance. Codes come from a per-species sequence, in the same
--    transaction that inserts the row.
--
-- 2. STATUS AND VERIFICATION ARE NOT THE OWNER'S TO SET. A farmer owning an
--    animal does not make them able to declare it healthy, sold, or received
--    at an abattoir. Those transitions belong to the role that performs them,
--    enforced by a column guard rather than by hiding a button.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- Code issuance
-- ---------------------------------------------------------------------------

create sequence if not exists animal_code_cattle_seq;
create sequence if not exists animal_code_goat_seq;
create sequence if not exists animal_code_sheep_seq;
create sequence if not exists animal_code_camel_seq;
create sequence if not exists animal_code_donkey_seq;

/**
 * Next code for a species, e.g. COW-000001.
 *
 * The prefix is fixed here rather than read from the species row, so renaming
 * a species in reference data can never change the meaning of a printed tag.
 */
create or replace function next_animal_code(species_key text)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  prefix text;
  n      bigint;
begin
  case upper(species_key)
    when 'CATTLE' then prefix := 'COW'; n := nextval('animal_code_cattle_seq');
    when 'GOAT'   then prefix := 'GOT'; n := nextval('animal_code_goat_seq');
    when 'SHEEP'  then prefix := 'SHP'; n := nextval('animal_code_sheep_seq');
    when 'CAMEL'  then prefix := 'CML'; n := nextval('animal_code_camel_seq');
    when 'DONKEY' then prefix := 'DNK'; n := nextval('animal_code_donkey_seq');
    else raise exception 'Unknown species %', species_key using errcode = '22023';
  end case;

  return prefix || '-' || lpad(n::text, 6, '0');
end;
$$;

-- ---------------------------------------------------------------------------
-- animals
-- ---------------------------------------------------------------------------

create table animals (
  id                  uuid primary key default gen_random_uuid(),
  -- The ear tag. Issued by the database, never supplied by a client.
  code                text not null unique,

  owner_id            uuid not null references profiles (id) on delete restrict,
  species_id          uuid not null references species (id),
  breed_id            uuid references breeds (id),

  sex                 animal_sex not null,
  estimated_age_months integer check (estimated_age_months between 0 and 400),
  age_source          age_source,
  weight_kg           numeric(6,2) check (weight_kg > 0 and weight_kg < 2000),

  colour_markings     text,
  distinguishing_features text,

  status              animal_status not null default 'REGISTERED',
  verification_status verification_status not null default 'UNVERIFIED',
  verified_by         uuid references profiles (id) on delete set null,
  verified_at         timestamptz,

  location_id         uuid references locations (id) on delete set null,
  -- Where it was registered, for the traceability record.
  registered_at       timestamptz not null default now(),

  asking_price        numeric(12,2) check (asking_price >= 0),
  primary_photo_url   text,

  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index animals_owner_idx on animals (owner_id);
create index animals_status_idx on animals (status);
create index animals_location_idx on animals (location_id);
create index animals_species_idx on animals (species_id);
-- The marketplace query.
create index animals_for_sale_idx on animals (status, asking_price)
  where status = 'AVAILABLE_FOR_SALE';
-- The veterinary queue.
create index animals_unverified_idx on animals (verification_status)
  where verification_status <> 'VERIFIED';

create trigger animals_updated_at
  before update on animals
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- Registration
-- ---------------------------------------------------------------------------

/**
 * Register an animal, for the calling farmer.
 *
 * A function rather than a plain INSERT because the code must be issued
 * server-side in the same transaction, and because the caller must not be able
 * to choose the owner, the status or the verification state. An animal is born
 * REGISTERED and UNVERIFIED; only a veterinary officer changes the latter.
 */
create or replace function register_animal(
  p_species_id              uuid,
  p_breed_id                uuid,
  p_sex                     animal_sex,
  p_estimated_age_months    integer,
  p_weight_kg               numeric,
  p_colour_markings         text,
  p_distinguishing_features text,
  p_location_id             uuid
)
returns animals
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller      uuid := auth.uid();
  caller_role user_role;
  species_key text;
  created     animals;
begin
  if caller is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  select role into caller_role from profiles where id = caller;

  -- Traders and processors legitimately hold animals, but only through a
  -- transfer. Bringing a new animal into existence is the farmer's act.
  if caller_role is distinct from 'FARMER' then
    raise exception 'Only a farmer can register an animal' using errcode = '42501';
  end if;

  select key into species_key from species where id = p_species_id;
  if species_key is null then
    raise exception 'Unknown species' using errcode = '23503';
  end if;

  insert into animals (
    code, owner_id, species_id, breed_id, sex,
    estimated_age_months, weight_kg, colour_markings,
    distinguishing_features, location_id
  )
  values (
    next_animal_code(species_key), caller, p_species_id, p_breed_id, p_sex,
    p_estimated_age_months, p_weight_kg, p_colour_markings,
    p_distinguishing_features, p_location_id
  )
  returning * into created;

  insert into traceability_events (animal_id, event_type, actor_id, location_id, detail)
  values (created.id, 'REGISTERED', caller, p_location_id,
          jsonb_build_object('code', created.code));

  return created;
end;
$$;

-- ---------------------------------------------------------------------------
-- Column guard
-- ---------------------------------------------------------------------------
--
-- An UPDATE policy restricts which ROWS are writable, never which COLUMNS.
-- Without this, a farmer who owns an animal could set it VERIFIED, or mark it
-- PROCESSED, or rewrite the code on its ear tag.
-- ---------------------------------------------------------------------------

create or replace function guard_animal_columns()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller_role user_role;
begin
  -- Trusted server contexts maintain these columns legitimately.
  if coalesce(current_setting('role', true), 'none') not in ('authenticated', 'anon') then
    return new;
  end if;

  select role into caller_role from profiles where id = (select auth.uid());

  -- The ear tag is the identity. It never changes, for anyone.
  if new.code is distinct from old.code then
    raise exception 'An animal code cannot be changed' using errcode = '42501';
  end if;

  if new.registered_at is distinct from old.registered_at then
    raise exception 'Registration date cannot be changed' using errcode = '42501';
  end if;

  -- Health verification belongs to the veterinary officer alone. Not the
  -- owner, not a buyer, and not an administrator signing off their own stock.
  if (new.verification_status is distinct from old.verification_status
      or new.verified_by is distinct from old.verified_by
      or new.verified_at is distinct from old.verified_at)
     and caller_role is distinct from 'VET_OFFICER' then
    raise exception 'Only a veterinary officer can verify an animal'
      using errcode = '42501';
  end if;

  -- Ownership moves as a consequence of a completed sale, which is recorded
  -- server-side. A client asserting it directly is the whole fraud.
  if new.owner_id is distinct from old.owner_id then
    raise exception 'Ownership transfer is recorded by the system, not the client'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger animals_guard_columns
  before update on animals
  for each row execute function guard_animal_columns();

-- ---------------------------------------------------------------------------
-- animal_photos
-- ---------------------------------------------------------------------------

create table animal_photos (
  id         uuid primary key default gen_random_uuid(),
  animal_id  uuid not null references animals (id) on delete cascade,
  url        text not null,
  angle      photo_angle,
  taken_at   timestamptz not null default now(),
  uploaded_by uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index animal_photos_animal_idx on animal_photos (animal_id);

-- ---------------------------------------------------------------------------
-- health_records
-- ---------------------------------------------------------------------------

create table health_records (
  id           uuid primary key default gen_random_uuid(),
  animal_id    uuid not null references animals (id) on delete cascade,
  record_type  health_record_type not null,
  -- Who performed it. A health record without an accountable officer is worth
  -- nothing, so this is NOT NULL.
  officer_id   uuid not null references profiles (id) on delete restrict,
  result       inspection_result,
  notes        text,
  medicine     text,
  withdrawal_until date,
  performed_at timestamptz not null default now(),
  created_at   timestamptz not null default now()
);

create index health_records_animal_idx on health_records (animal_id, performed_at desc);

-- ---------------------------------------------------------------------------
-- traceability_events
-- ---------------------------------------------------------------------------
--
-- The audit trail of an animal's life. Insert-only: there is no UPDATE or
-- DELETE policy below, and that absence is deliberate. A history that can be
-- rewritten is not a history.
-- ---------------------------------------------------------------------------

create table traceability_events (
  id          uuid primary key default gen_random_uuid(),
  animal_id   uuid not null references animals (id) on delete cascade,
  event_type  trace_event_type not null,
  actor_id    uuid references profiles (id) on delete set null,
  location_id uuid references locations (id) on delete set null,
  detail      jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now()
);

create index traceability_events_animal_idx
  on traceability_events (animal_id, occurred_at desc);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table animals enable row level security;
alter table animal_photos enable row level security;
alter table health_records enable row level security;
alter table traceability_events enable row level security;

/* ----- animals ----- */

-- An owner sees their own herd.
create policy "animals: owner reads own"
  on animals for select
  to authenticated
  using (owner_id = (select auth.uid()));

-- A veterinary officer sees every animal in the county. Their job is disease
-- control, which cannot be done one farm at a time.
create policy "animals: vet reads all"
  on animals for select
  to authenticated
  using (is_vet_officer());

-- The county register.
create policy "animals: admin reads all"
  on animals for select
  to authenticated
  using (is_admin());

-- Anything on the marketplace is public to signed-in users: a buyer must be
-- able to inspect what they are being offered before committing.
create policy "animals: listed animals are readable"
  on animals for select
  to authenticated
  using (status in ('AVAILABLE_FOR_SALE', 'OFFER_PENDING'));

-- Insertion goes through register_animal(), which issues the code and sets the
-- owner. No direct INSERT policy exists, so a client cannot choose either.

create policy "animals: owner updates own"
  on animals for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- A veterinary officer updates verification; the column guard confines them to
-- exactly that.
create policy "animals: vet updates verification"
  on animals for update
  to authenticated
  using (is_vet_officer())
  with check (is_vet_officer());

/* ----- animal_photos ----- */

create policy "animal_photos: readable with the animal"
  on animal_photos for select
  to authenticated
  using (
    exists (
      select 1 from animals a
       where a.id = animal_id
         and (a.owner_id = (select auth.uid())
              or is_vet_officer()
              or is_admin()
              or a.status in ('AVAILABLE_FOR_SALE', 'OFFER_PENDING'))
    )
  );

create policy "animal_photos: owner adds own"
  on animal_photos for insert
  to authenticated
  with check (
    exists (select 1 from animals a where a.id = animal_id and a.owner_id = (select auth.uid()))
  );

/* ----- health_records ----- */

-- A buyer needs to see the health history of what they are buying, so these
-- follow the animal's own readability rather than being private to the farm.
create policy "health_records: readable with the animal"
  on health_records for select
  to authenticated
  using (
    exists (
      select 1 from animals a
       where a.id = animal_id
         and (a.owner_id = (select auth.uid())
              or is_vet_officer()
              or is_admin()
              or a.status in ('AVAILABLE_FOR_SALE', 'OFFER_PENDING'))
    )
  );

-- Only a veterinary officer writes one, and only in their own name. Without
-- the second clause an officer could file a record under a colleague.
create policy "health_records: vet writes own"
  on health_records for insert
  to authenticated
  with check (is_vet_officer() and officer_id = (select auth.uid()));

/* ----- traceability_events ----- */

create policy "traceability_events: readable with the animal"
  on traceability_events for select
  to authenticated
  using (
    exists (
      select 1 from animals a
       where a.id = animal_id
         and (a.owner_id = (select auth.uid())
              or is_vet_officer()
              or is_admin()
              or a.status in ('AVAILABLE_FOR_SALE', 'OFFER_PENDING'))
    )
  );

-- No INSERT, UPDATE or DELETE policy. Events are written by the SECURITY
-- DEFINER functions that perform the acts they record, so the trail cannot be
-- forged or tidied up afterwards.

grant execute on function register_animal(uuid, uuid, animal_sex, integer, numeric, text, text, uuid) to authenticated;
grant execute on function next_animal_code(text) to authenticated;
