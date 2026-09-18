-- ---------------------------------------------------------------------------
-- Processing: from the abattoir gate to a dispatched batch of meat
-- ---------------------------------------------------------------------------
--
-- This is the half of the chain that gives the whole system its point. A
-- traceability platform that stops at the sale can tell you who owned an
-- animal; it cannot tell you which animal a cut of meat came from. That link
-- is made here, and it is made by foreign key rather than by paperwork.
--
-- The rules:
--
-- 1. A PROCESSOR RECEIVES ONLY WHAT THEY OWN. Ownership arrives through the
--    sale in the previous migration, so an abattoir cannot take delivery of an
--    animal it has not bought -- which is how stolen stock enters a food chain.
--
-- 2. INSPECTION IS THE VETERINARY OFFICER'S ACT, NOT THE ABATTOIR'S. Ante- and
--    post-mortem judgements are written by a vet, in their own name. A
--    processor that could pass its own carcasses is an unsupervised abattoir.
--
-- 3. THE STAGES ARE ORDERED. You cannot slaughter what has not passed ante
--    mortem, and you cannot make a batch from a condemned carcass. Each
--    function checks the stage it follows, so the order is a property of the
--    database rather than of the screens.
-- ---------------------------------------------------------------------------

create sequence if not exists meat_batch_seq;

/**
 * Next batch code, e.g. BRA-B-000001.
 *
 * Distinct prefix from the animal codes: a batch and an animal are different
 * kinds of thing, and a code that could be either is a code that gets scanned
 * into the wrong screen.
 */
create or replace function next_batch_code()
returns text
language sql
security definer
set search_path = public, pg_temp
as $$
  select 'BRA-B-' || lpad(nextval('meat_batch_seq')::text, 6, '0');
$$;

-- ---------------------------------------------------------------------------
-- processing_records
-- ---------------------------------------------------------------------------
--
-- One row per animal that enters a facility, carrying the whole journey. Kept
-- as a single row rather than a table of stage events because each stage
-- happens at most once, and a wide row makes "where is this carcass now" a
-- lookup rather than an aggregation.
-- ---------------------------------------------------------------------------

create table processing_records (
  id                uuid primary key default gen_random_uuid(),
  animal_id         uuid not null references animals (id) on delete restrict,
  processor_id      uuid not null references profiles (id) on delete restrict,

  status            processing_status not null default 'RECEIVED',

  received_at       timestamptz not null default now(),
  intake_notes      text,

  ante_mortem_result inspection_result,
  ante_mortem_by     uuid references profiles (id) on delete set null,
  ante_mortem_at     timestamptz,
  ante_mortem_notes  text,

  slaughtered_at     timestamptz,
  slaughter_method   slaughter_method,
  carcass_weight_kg  numeric(7,2) check (carcass_weight_kg > 0 and carcass_weight_kg < 1500),
  carcass_grade      carcass_grade,

  post_mortem_result inspection_result,
  post_mortem_by     uuid references profiles (id) on delete set null,
  post_mortem_at     timestamptz,
  post_mortem_notes  text,

  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- An animal is received once. Without this, a second intake row would fork the
-- carcass history and both forks would look authentic.
create unique index processing_records_animal_uniq on processing_records (animal_id);
create index processing_records_processor_idx on processing_records (processor_id, received_at desc);
create index processing_records_status_idx on processing_records (status);
-- The veterinary queue at the abattoir.
create index processing_records_awaiting_vet_idx on processing_records (status)
  where status in ('RECEIVED', 'SLAUGHTERED');

create trigger processing_records_updated_at
  before update on processing_records
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- meat_batches
-- ---------------------------------------------------------------------------
--
-- animal_id is carried alongside processing_record_id, denormalised on
-- purpose: this column is the traceability claim, and a scan in a butchery
-- should reach the animal in one hop rather than through a join that a future
-- schema change could quietly break.
-- ---------------------------------------------------------------------------

create table meat_batches (
  id                   uuid primary key default gen_random_uuid(),
  batch_code           text not null unique,

  processing_record_id uuid not null references processing_records (id) on delete restrict,
  animal_id            uuid not null references animals (id) on delete restrict,
  processor_id         uuid not null references profiles (id) on delete restrict,

  product_type         meat_product_type not null,
  weight_kg            numeric(7,2) not null check (weight_kg > 0),
  storage_condition    storage_condition not null default 'CHILLED',

  destination_type     destination_type,
  destination_name     text,

  dispatched_at        timestamptz,

  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create index meat_batches_animal_idx on meat_batches (animal_id);
create index meat_batches_processor_idx on meat_batches (processor_id, created_at desc);
create index meat_batches_record_idx on meat_batches (processing_record_id);

create trigger meat_batches_updated_at
  before update on meat_batches
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- Intake
-- ---------------------------------------------------------------------------

/**
 * Take delivery of an animal at the facility.
 *
 * Ownership is the gate. The processor must already have bought the animal
 * through the marketplace, which means there is a transaction, a confirmed
 * payment and a transfer behind every intake -- the provenance a meat
 * inspector would otherwise have to take on trust.
 */
create or replace function receive_animal(
  p_animal_id uuid,
  p_notes     text default null
)
returns processing_records
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller      uuid := auth.uid();
  caller_role user_role;
  target      animals;
  created     processing_records;
begin
  if caller is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  select role into caller_role from profiles where id = caller;

  if caller_role is distinct from 'PROCESSOR' then
    raise exception 'Only a processor can receive an animal' using errcode = '42501';
  end if;

  select * into target from animals where id = p_animal_id;
  if target.id is null then
    raise exception 'No such animal' using errcode = 'P0002';
  end if;

  if target.owner_id <> caller then
    raise exception 'You can only receive an animal you have bought' using errcode = '42501';
  end if;

  if target.status in ('RECEIVED', 'SLAUGHTERED', 'PROCESSED') then
    raise exception 'This animal is already at a facility' using errcode = '42501';
  end if;

  -- A flagged animal is one a vet has refused. It does not enter the food
  -- chain, whoever owns it.
  if target.status = 'FLAGGED' then
    raise exception 'This animal has been flagged and cannot be processed'
      using errcode = '42501';
  end if;

  insert into processing_records (animal_id, processor_id, intake_notes)
  values (p_animal_id, caller, p_notes)
  returning * into created;

  update animals set status = 'RECEIVED' where id = p_animal_id;

  insert into traceability_events (animal_id, event_type, actor_id, location_id, detail)
  values (p_animal_id, 'RECEIVED_AT_FACILITY', caller, target.location_id,
          jsonb_build_object('processing_id', created.id));

  return created;
end;
$$;

-- ---------------------------------------------------------------------------
-- Inspection
-- ---------------------------------------------------------------------------

/**
 * Record an ante-mortem or post-mortem inspection.
 *
 * The veterinary officer, and only the veterinary officer. The stage decides
 * which columns are written and which status follows, so one function covers
 * both without the caller being able to write a post-mortem result onto an
 * animal that is still alive.
 */
create or replace function record_inspection(
  p_processing_id uuid,
  p_stage         inspection_stage,
  p_result        inspection_result,
  p_notes         text default null
)
returns processing_records
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller  uuid := auth.uid();
  current processing_records;
  updated processing_records;
  target  animals;
begin
  if caller is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  if not is_vet_officer() then
    raise exception 'Only a veterinary officer can record an inspection'
      using errcode = '42501';
  end if;

  select * into current from processing_records where id = p_processing_id;
  if current.id is null then
    raise exception 'No such processing record' using errcode = 'P0002';
  end if;

  select * into target from animals where id = current.animal_id;

  if p_stage = 'ANTE_MORTEM' then
    if current.status <> 'RECEIVED' then
      raise exception 'Ante-mortem inspection happens at intake, and this animal has moved past it'
        using errcode = '42501';
    end if;

    update processing_records
       set ante_mortem_result = p_result,
           ante_mortem_by = caller,
           ante_mortem_at = now(),
           ante_mortem_notes = p_notes,
           status = case when p_result = 'REJECT' then 'ANTE_MORTEM_REJECTED'::processing_status
                         else 'ANTE_MORTEM_PASSED'::processing_status end
     where id = p_processing_id
    returning * into updated;

    -- A refusal at the gate takes the animal out of the food chain entirely.
    if p_result = 'REJECT' then
      update animals set status = 'FLAGGED' where id = current.animal_id;
    end if;

  elsif p_stage = 'POST_MORTEM' then
    if current.status <> 'SLAUGHTERED' then
      raise exception 'Post-mortem inspection follows slaughter' using errcode = '42501';
    end if;

    update processing_records
       set post_mortem_result = p_result,
           post_mortem_by = caller,
           post_mortem_at = now(),
           post_mortem_notes = p_notes,
           status = case when p_result = 'REJECT' then 'POST_MORTEM_CONDEMNED'::processing_status
                         else 'POST_MORTEM_PASSED'::processing_status end
     where id = p_processing_id
    returning * into updated;

  else
    raise exception 'Unknown inspection stage' using errcode = '22023';
  end if;

  insert into health_records (animal_id, record_type, officer_id, result, notes)
  values (current.animal_id, 'ROUTINE_EXAMINATION', caller, p_result, p_notes);

  insert into traceability_events (animal_id, event_type, actor_id, location_id, detail)
  values (current.animal_id,
          case when p_stage = 'ANTE_MORTEM' then 'ANTE_MORTEM_INSPECTION'::trace_event_type
               else 'POST_MORTEM_INSPECTION'::trace_event_type end,
          caller, target.location_id,
          jsonb_build_object('result', p_result, 'notes', p_notes));

  insert into notifications (profile_id, notification_type, category, title_key, body_key, params, deep_link)
  values (current.processor_id, 'PROCESSING_UPDATE', 'PROCESSING',
          'notification.PROCESSING_UPDATE.title', 'notification.PROCESSING_UPDATE.body',
          jsonb_build_object('code', target.code, 'stage', p_stage, 'result', p_result),
          '/animal/' || target.code);

  return updated;
end;
$$;

-- ---------------------------------------------------------------------------
-- Slaughter
-- ---------------------------------------------------------------------------

/**
 * Record the slaughter and the carcass it produced.
 *
 * Gated on a passed ante-mortem, which is the rule that keeps a visibly sick
 * animal out of the food chain. Halal is a first-class method here because it
 * is what most of this county buys.
 */
create or replace function record_slaughter(
  p_processing_id  uuid,
  p_method         slaughter_method,
  p_carcass_weight numeric,
  p_grade          carcass_grade default null
)
returns processing_records
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller  uuid := auth.uid();
  current processing_records;
  updated processing_records;
  target  animals;
begin
  if caller is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  select * into current from processing_records where id = p_processing_id;
  if current.id is null then
    raise exception 'No such processing record' using errcode = 'P0002';
  end if;

  if current.processor_id <> caller then
    raise exception 'This animal is not at your facility' using errcode = '42501';
  end if;

  if current.status <> 'ANTE_MORTEM_PASSED' then
    raise exception 'A veterinary officer must pass this animal at ante mortem first'
      using errcode = '42501';
  end if;

  if p_carcass_weight is null or p_carcass_weight <= 0 then
    raise exception 'A carcass weight is required' using errcode = '22023';
  end if;

  update processing_records
     set status = 'SLAUGHTERED',
         slaughtered_at = now(),
         slaughter_method = p_method,
         carcass_weight_kg = p_carcass_weight,
         carcass_grade = p_grade
   where id = p_processing_id
  returning * into updated;

  update animals set status = 'SLAUGHTERED' where id = current.animal_id
  returning * into target;

  insert into traceability_events (animal_id, event_type, actor_id, location_id, detail)
  values (current.animal_id, 'SLAUGHTERED', caller, target.location_id,
          jsonb_build_object('method', p_method, 'carcass_weight_kg', p_carcass_weight,
                             'grade', p_grade));

  return updated;
end;
$$;

-- ---------------------------------------------------------------------------
-- Batching and dispatch
-- ---------------------------------------------------------------------------

/**
 * Create a batch of meat from an inspected carcass.
 *
 * The batch code is issued by the database for the same reason animal codes
 * are: a code a client could choose is a code that can be duplicated onto
 * meat of unknown origin.
 */
create or replace function create_meat_batch(
  p_processing_id    uuid,
  p_product_type     meat_product_type,
  p_weight_kg        numeric,
  p_storage          storage_condition default 'CHILLED',
  p_destination_type destination_type default null,
  p_destination_name text default null
)
returns meat_batches
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller  uuid := auth.uid();
  current processing_records;
  created meat_batches;
  target  animals;
begin
  if caller is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  select * into current from processing_records where id = p_processing_id;
  if current.id is null then
    raise exception 'No such processing record' using errcode = 'P0002';
  end if;

  if current.processor_id <> caller then
    raise exception 'This carcass is not at your facility' using errcode = '42501';
  end if;

  if current.status not in ('POST_MORTEM_PASSED', 'PROCESSED') then
    raise exception 'This carcass must pass post-mortem inspection before it can be batched'
      using errcode = '42501';
  end if;

  if p_weight_kg is null or p_weight_kg <= 0 then
    raise exception 'A batch weight is required' using errcode = '22023';
  end if;

  select * into target from animals where id = current.animal_id;

  insert into meat_batches (
    batch_code, processing_record_id, animal_id, processor_id,
    product_type, weight_kg, storage_condition, destination_type, destination_name
  )
  values (
    next_batch_code(), p_processing_id, current.animal_id, caller,
    p_product_type, p_weight_kg, p_storage, p_destination_type, p_destination_name
  )
  returning * into created;

  update processing_records set status = 'PROCESSED' where id = p_processing_id;
  update animals set status = 'PROCESSED' where id = current.animal_id;

  insert into traceability_events (animal_id, event_type, actor_id, location_id, detail)
  values (current.animal_id, 'MEAT_BATCH_CREATED', caller, target.location_id,
          jsonb_build_object('batch_code', created.batch_code,
                             'product_type', p_product_type, 'weight_kg', p_weight_kg));

  return created;
end;
$$;

/**
 * Send a batch out of the facility.
 *
 * The last event the platform can witness. After this the meat is in somebody
 * else hands, and the batch code on the box is what carries the history.
 */
create or replace function dispatch_batch(
  p_batch_id         uuid,
  p_destination_type destination_type default null,
  p_destination_name text default null
)
returns meat_batches
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller  uuid := auth.uid();
  current meat_batches;
  updated meat_batches;
  target  animals;
begin
  if caller is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  select * into current from meat_batches where id = p_batch_id;
  if current.id is null then
    raise exception 'No such batch' using errcode = 'P0002';
  end if;

  if current.processor_id <> caller then
    raise exception 'This batch is not yours to dispatch' using errcode = '42501';
  end if;

  if current.dispatched_at is not null then
    raise exception 'This batch has already been dispatched' using errcode = '42501';
  end if;

  update meat_batches
     set dispatched_at = now(),
         destination_type = coalesce(p_destination_type, destination_type),
         destination_name = coalesce(p_destination_name, destination_name)
   where id = p_batch_id
  returning * into updated;

  update processing_records set status = 'DISPATCHED'
   where id = current.processing_record_id;

  select * into target from animals where id = current.animal_id;

  insert into traceability_events (animal_id, event_type, actor_id, location_id, detail)
  values (current.animal_id, 'DISPATCHED', caller, target.location_id,
          jsonb_build_object('batch_code', current.batch_code,
                             'destination', coalesce(p_destination_name, updated.destination_name)));

  return updated;
end;
$$;

-- ---------------------------------------------------------------------------
-- Readable views
-- ---------------------------------------------------------------------------

create or replace view processing_rows
with (security_invoker = on)
as
select
  p.id,
  p.animal_id,
  a.code              as animal_code,
  s.key               as species_key,
  b.name              as breed_name,
  p.processor_id,
  proc.full_name      as processor_name,
  p.status,
  p.received_at,
  p.intake_notes,
  p.ante_mortem_result,
  p.ante_mortem_at,
  p.ante_mortem_notes,
  vet_ante.full_name  as ante_mortem_officer,
  p.slaughtered_at,
  p.slaughter_method,
  p.carcass_weight_kg,
  p.carcass_grade,
  p.post_mortem_result,
  p.post_mortem_at,
  p.post_mortem_notes,
  vet_post.full_name  as post_mortem_officer,
  p.created_at,
  p.updated_at
from processing_records p
join animals a on a.id = p.animal_id
join species s on s.id = a.species_id
left join breeds b on b.id = a.breed_id
left join profiles proc     on proc.id     = p.processor_id
left join profiles vet_ante on vet_ante.id = p.ante_mortem_by
left join profiles vet_post on vet_post.id = p.post_mortem_by;

create or replace view meat_batch_rows
with (security_invoker = on)
as
select
  m.id,
  m.batch_code,
  m.processing_record_id,
  m.animal_id,
  a.code           as animal_code,
  s.key            as species_key,
  m.processor_id,
  proc.full_name   as processor_name,
  m.product_type,
  m.weight_kg,
  m.storage_condition,
  m.destination_type,
  m.destination_name,
  m.dispatched_at,
  m.created_at
from meat_batches m
join animals a on a.id = m.animal_id
join species s on s.id = a.species_id
left join profiles proc on proc.id = m.processor_id;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table processing_records enable row level security;
alter table meat_batches enable row level security;

/* ----- processing_records ----- */

create policy "processing_records: processor reads own"
  on processing_records for select
  to authenticated
  using (processor_id = (select auth.uid()));

-- The vet needs the whole facility queue, not one abattoir at a time: meat
-- inspection is a public health duty, not a service to a client.
create policy "processing_records: vet reads all"
  on processing_records for select
  to authenticated
  using (is_vet_officer());

create policy "processing_records: admin reads all"
  on processing_records for select
  to authenticated
  using (is_admin());

-- The farmer who raised the animal can follow where it ended up. This is the
-- traceability promise running backwards, and it costs nothing to honour.
create policy "processing_records: previous owner follows their animal"
  on processing_records for select
  to authenticated
  using (
    exists (
      select 1 from transactions t
       where t.animal_id = processing_records.animal_id
         and t.seller_id = (select auth.uid())
    )
  );

/* ----- meat_batches ----- */

create policy "meat_batches: processor reads own"
  on meat_batches for select
  to authenticated
  using (processor_id = (select auth.uid()));

create policy "meat_batches: vet reads all"
  on meat_batches for select
  to authenticated
  using (is_vet_officer());

create policy "meat_batches: admin reads all"
  on meat_batches for select
  to authenticated
  using (is_admin());

-- No INSERT or UPDATE policy on either table. Every stage is a function that
-- checks the caller role, the facility and the stage before it. A processor
-- able to UPDATE processing_records directly could write its own post-mortem
-- pass, which is the one thing this file exists to prevent.

grant execute on function receive_animal(uuid, text) to authenticated;
grant execute on function record_inspection(uuid, inspection_stage, inspection_result, text) to authenticated;
grant execute on function record_slaughter(uuid, slaughter_method, numeric, carcass_grade) to authenticated;
grant execute on function create_meat_batch(uuid, meat_product_type, numeric, storage_condition, destination_type, text) to authenticated;
grant execute on function dispatch_batch(uuid, destination_type, text) to authenticated;
grant execute on function next_batch_code() to authenticated;
grant select on processing_rows to authenticated;
grant select on meat_batch_rows to authenticated;
