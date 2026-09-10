-- ---------------------------------------------------------------------------
-- Reference data: species, breeds and the administrative hierarchy
-- ---------------------------------------------------------------------------
--
-- These tables are readable by every authenticated user and writable only by
-- an administrator. They are cached aggressively on the client and refreshed
-- on connect, so every row here must be safe to serve from a stale copy.
-- ---------------------------------------------------------------------------

-- Shared trigger: keep updated_at honest without trusting the client to send it.
create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- species
-- ---------------------------------------------------------------------------

create table species (
  id           uuid primary key default gen_random_uuid(),
  key          text not null unique,
  -- Three-letter prefix printed on every ear tag, e.g. COW. Permanent:
  -- changing one would orphan every tag already in the field.
  code         text not null unique check (code ~ '^[A-Z]{3}$'),
  name_en      text not null,
  name_sw      text not null,
  sort_order   integer not null default 0,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create trigger species_updated_at
  before update on species
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- breeds
-- ---------------------------------------------------------------------------

create table breeds (
  id            uuid primary key default gen_random_uuid(),
  species_id    uuid not null references species (id) on delete restrict,
  name          text not null,
  is_indigenous boolean not null default true,
  sort_order    integer not null default 0,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  unique (species_id, name)
);

create index breeds_species_id_idx on breeds (species_id);

create trigger breeds_updated_at
  before update on breeds
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- locations
-- ---------------------------------------------------------------------------
--
-- Self-referencing hierarchy: county > sub-county > ward > village.

create table locations (
  id         uuid primary key default gen_random_uuid(),
  parent_id  uuid references locations (id) on delete restrict,
  level      location_level not null,
  name       text not null,
  latitude   double precision,
  longitude  double precision,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Only a county may be a root; everything else needs a parent.
  constraint locations_root_is_county
    check ((parent_id is null) = (level = 'COUNTY')),

  unique (parent_id, name)
);

create index locations_parent_id_idx on locations (parent_id);
create index locations_level_idx on locations (level);

create trigger locations_updated_at
  before update on locations
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- Resolve a location to its full ancestry in one call.
-- ---------------------------------------------------------------------------
--
-- STABLE and read-only, so it is safe to use inside RLS policies and views.

create or replace function location_path(target uuid)
returns table (county text, sub_county text, ward text, village text)
language sql
stable
as $$
  with recursive ancestry as (
    select l.id, l.parent_id, l.level, l.name
    from locations l
    where l.id = target

    union all

    select p.id, p.parent_id, p.level, p.name
    from locations p
    join ancestry a on a.parent_id = p.id
  )
  select
    max(name) filter (where level = 'COUNTY')     as county,
    max(name) filter (where level = 'SUB_COUNTY') as sub_county,
    max(name) filter (where level = 'WARD')       as ward,
    max(name) filter (where level = 'VILLAGE')    as village
  from ancestry;
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
--
-- Default deny: enabling RLS without a permissive policy makes a table
-- unreadable, which is the posture we want everywhere. Reference data then
-- gets an explicit read policy for authenticated users.
--
-- Write policies are added in the policies migration, once the role helper
-- exists.

alter table species   enable row level security;
alter table breeds    enable row level security;
alter table locations enable row level security;

create policy "reference: species readable by authenticated"
  on species for select
  to authenticated
  using (true);

create policy "reference: breeds readable by authenticated"
  on breeds for select
  to authenticated
  using (true);

create policy "reference: locations readable by authenticated"
  on locations for select
  to authenticated
  using (true);
