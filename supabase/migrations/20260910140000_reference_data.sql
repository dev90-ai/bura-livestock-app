-- ---------------------------------------------------------------------------
-- Reference data for Tana River County
-- ---------------------------------------------------------------------------
--
-- This is canonical production data, not test fixtures, so it belongs in a
-- migration rather than seed.sql: the app cannot register an animal without a
-- species, and cannot place a farmer without a ward.
--
-- UUIDs are fixed rather than generated. Rows here are referenced by animals,
-- profiles and listings, so a regenerated id on a re-run would orphan them.
-- Every insert is idempotent for the same reason.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- Species
-- ---------------------------------------------------------------------------
--
-- The three-letter code is printed on every ear tag and is permanent:
-- changing one would orphan tags already fitted to animals in the field.

insert into species (id, key, code, name_en, name_sw, sort_order) values
  ('5ec10000-0000-4000-8000-000000000001', 'CATTLE', 'COW', 'Cattle', 'Ng''ombe', 1),
  ('5ec10000-0000-4000-8000-000000000002', 'GOAT',   'GOT', 'Goat',   'Mbuzi',   2),
  ('5ec10000-0000-4000-8000-000000000003', 'SHEEP',  'SHP', 'Sheep',  'Kondoo',  3),
  ('5ec10000-0000-4000-8000-000000000004', 'CAMEL',  'CML', 'Camel',  'Ngamia',  4),
  ('5ec10000-0000-4000-8000-000000000005', 'DONKEY', 'DNK', 'Donkey', 'Punda',   5)
on conflict (id) do update
  set name_en = excluded.name_en,
      name_sw = excluded.name_sw,
      sort_order = excluded.sort_order;

-- ---------------------------------------------------------------------------
-- Breeds
-- ---------------------------------------------------------------------------
--
-- The breeds actually kept in Tana River. A list featuring Holstein-Friesian
-- would not survive one look from anyone who knows the county.

insert into breeds (id, species_id, name, is_indigenous, sort_order) values
  -- Cattle
  ('b7ee0000-0000-4000-8000-000000000001', '5ec10000-0000-4000-8000-000000000001', 'Boran',           true,  1),
  ('b7ee0000-0000-4000-8000-000000000002', '5ec10000-0000-4000-8000-000000000001', 'Sahiwal',         true,  2),
  ('b7ee0000-0000-4000-8000-000000000003', '5ec10000-0000-4000-8000-000000000001', 'Orma Boran',      true,  3),
  ('b7ee0000-0000-4000-8000-000000000004', '5ec10000-0000-4000-8000-000000000001', 'Zebu',            true,  4),
  ('b7ee0000-0000-4000-8000-000000000005', '5ec10000-0000-4000-8000-000000000001', 'Friesian cross',  false, 5),
  -- Goats
  ('b7ee0000-0000-4000-8000-000000000006', '5ec10000-0000-4000-8000-000000000002', 'Galla',              true,  6),
  ('b7ee0000-0000-4000-8000-000000000007', '5ec10000-0000-4000-8000-000000000002', 'Small East African', true,  7),
  ('b7ee0000-0000-4000-8000-000000000008', '5ec10000-0000-4000-8000-000000000002', 'Toggenburg cross',   false, 8),
  -- Sheep
  ('b7ee0000-0000-4000-8000-000000000009', '5ec10000-0000-4000-8000-000000000003', 'Red Maasai',        true,  9),
  ('b7ee0000-0000-4000-8000-000000000010', '5ec10000-0000-4000-8000-000000000003', 'Blackhead Persian', true,  10),
  ('b7ee0000-0000-4000-8000-000000000011', '5ec10000-0000-4000-8000-000000000003', 'Dorper cross',      false, 11),
  -- Camels
  ('b7ee0000-0000-4000-8000-000000000012', '5ec10000-0000-4000-8000-000000000004', 'Somali',  true, 12),
  ('b7ee0000-0000-4000-8000-000000000013', '5ec10000-0000-4000-8000-000000000004', 'Turkana', true, 13),
  -- Donkeys
  ('b7ee0000-0000-4000-8000-000000000014', '5ec10000-0000-4000-8000-000000000005', 'Local', true, 14)
on conflict (id) do update
  set name = excluded.name,
      sort_order = excluded.sort_order;

-- ---------------------------------------------------------------------------
-- Administrative hierarchy
-- ---------------------------------------------------------------------------
--
-- Tana River County: three sub-counties and their gazetted wards. Inserted
-- parent-first because of the self-referencing foreign key.

insert into locations (id, parent_id, level, name, latitude, longitude) values
  ('10c00000-0000-4000-8000-000000000001', null, 'COUNTY', 'Tana River', -1.5, 39.8)
on conflict (id) do nothing;

insert into locations (id, parent_id, level, name) values
  ('10c00000-0000-4000-8000-000000000010', '10c00000-0000-4000-8000-000000000001', 'SUB_COUNTY', 'Galole'),
  ('10c00000-0000-4000-8000-000000000020', '10c00000-0000-4000-8000-000000000001', 'SUB_COUNTY', 'Garsen'),
  ('10c00000-0000-4000-8000-000000000030', '10c00000-0000-4000-8000-000000000001', 'SUB_COUNTY', 'Bura')
on conflict (id) do nothing;

insert into locations (id, parent_id, level, name, latitude, longitude) values
  -- Galole
  ('10c00000-0000-4000-8000-000000000011', '10c00000-0000-4000-8000-000000000010', 'WARD', 'Kinakomba',      -1.6208, 40.0361),
  ('10c00000-0000-4000-8000-000000000012', '10c00000-0000-4000-8000-000000000010', 'WARD', 'Mikinduni',      -1.7439, 40.0847),
  ('10c00000-0000-4000-8000-000000000013', '10c00000-0000-4000-8000-000000000010', 'WARD', 'Chewani',        -1.8564, 40.1122),
  ('10c00000-0000-4000-8000-000000000014', '10c00000-0000-4000-8000-000000000010', 'WARD', 'Wayu',           -1.4092, 39.9218),
  -- Garsen
  ('10c00000-0000-4000-8000-000000000021', '10c00000-0000-4000-8000-000000000020', 'WARD', 'Kipini East',    -2.5231, 40.5289),
  ('10c00000-0000-4000-8000-000000000022', '10c00000-0000-4000-8000-000000000020', 'WARD', 'Garsen South',   -2.4008, 40.2117),
  ('10c00000-0000-4000-8000-000000000023', '10c00000-0000-4000-8000-000000000020', 'WARD', 'Garsen Central', -2.2711, 40.1189),
  ('10c00000-0000-4000-8000-000000000024', '10c00000-0000-4000-8000-000000000020', 'WARD', 'Garsen West',    -2.1894, 39.9436),
  ('10c00000-0000-4000-8000-000000000025', '10c00000-0000-4000-8000-000000000020', 'WARD', 'Kipini West',    -2.4772, 40.3608),
  -- Bura
  ('10c00000-0000-4000-8000-000000000031', '10c00000-0000-4000-8000-000000000030', 'WARD', 'Chewele',        -1.1247, 39.8503),
  ('10c00000-0000-4000-8000-000000000032', '10c00000-0000-4000-8000-000000000030', 'WARD', 'Hirimani',       -1.0619, 39.9781),
  ('10c00000-0000-4000-8000-000000000033', '10c00000-0000-4000-8000-000000000030', 'WARD', 'Bangale',        -0.9403, 39.6842),
  ('10c00000-0000-4000-8000-000000000034', '10c00000-0000-4000-8000-000000000030', 'WARD', 'Sala',           -0.7128, 39.4017),
  ('10c00000-0000-4000-8000-000000000035', '10c00000-0000-4000-8000-000000000030', 'WARD', 'Madogo',         -0.4736, 39.2311)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Write policies for reference data
-- ---------------------------------------------------------------------------
--
-- Read policies were created alongside the tables. Writes are administrator
-- only: a farmer inventing a species would corrupt the tag prefix scheme for
-- everyone.

create policy "reference: admin writes species"
  on species for all to authenticated
  using (is_admin()) with check (is_admin());

create policy "reference: admin writes breeds"
  on breeds for all to authenticated
  using (is_admin()) with check (is_admin());

create policy "reference: admin writes locations"
  on locations for all to authenticated
  using (is_admin()) with check (is_admin());
