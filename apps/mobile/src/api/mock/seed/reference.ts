/**
 * Reference data: species, breeds and the Tana River administrative hierarchy.
 *
 * Breeds are the ones actually kept in Tana River -- Boran and Sahiwal cattle,
 * Galla goats, Red Maasai sheep, Somali camels -- rather than a generic list.
 * A demo that shows Holstein-Friesian in Bura would not survive one look from
 * anyone who knows the county.
 */

import type { Breed, Location, Species, Uuid } from '@bura/core';

function id(prefix: string, n: number): Uuid {
  return `${prefix}0000-0000-4000-8000-${String(n).padStart(12, '0')}` as Uuid;
}

export const SPECIES: readonly Species[] = [
  {
    id: id('5pec', 1),
    key: 'CATTLE',
    code: 'COW',
    nameEn: 'Cattle',
    nameSw: 'Ng’ombe',
    icon: 'nutrition',
    sortOrder: 1,
  },
  {
    id: id('5pec', 2),
    key: 'GOAT',
    code: 'GOT',
    nameEn: 'Goat',
    nameSw: 'Mbuzi',
    icon: 'paw',
    sortOrder: 2,
  },
  {
    id: id('5pec', 3),
    key: 'SHEEP',
    code: 'SHP',
    nameEn: 'Sheep',
    nameSw: 'Kondoo',
    icon: 'cloud',
    sortOrder: 3,
  },
  {
    id: id('5pec', 4),
    key: 'CAMEL',
    code: 'CML',
    nameEn: 'Camel',
    nameSw: 'Ngamia',
    icon: 'trail-sign',
    sortOrder: 4,
  },
  {
    id: id('5pec', 5),
    key: 'DONKEY',
    code: 'DNK',
    nameEn: 'Donkey',
    nameSw: 'Punda',
    icon: 'walk',
    sortOrder: 5,
  },
];

export const SPECIES_BY_KEY: Readonly<Record<string, Species>> = Object.fromEntries(
  SPECIES.map((s) => [s.key, s]),
);

const breed = (n: number, speciesKey: string, name: string, indigenous: boolean): Breed => ({
  id: id('b7ee', n),
  speciesId: (SPECIES_BY_KEY[speciesKey] as Species).id,
  name,
  isIndigenous: indigenous,
  sortOrder: n,
});

export const BREEDS: readonly Breed[] = [
  breed(1, 'CATTLE', 'Boran', true),
  breed(2, 'CATTLE', 'Sahiwal', true),
  breed(3, 'CATTLE', 'Orma Boran', true),
  breed(4, 'CATTLE', 'Zebu', true),
  breed(5, 'CATTLE', 'Friesian cross', false),
  breed(6, 'GOAT', 'Galla', true),
  breed(7, 'GOAT', 'Small East African', true),
  breed(8, 'GOAT', 'Toggenburg cross', false),
  breed(9, 'SHEEP', 'Red Maasai', true),
  breed(10, 'SHEEP', 'Blackhead Persian', true),
  breed(11, 'SHEEP', 'Dorper cross', false),
  breed(12, 'CAMEL', 'Somali', true),
  breed(13, 'CAMEL', 'Turkana', true),
  breed(14, 'DONKEY', 'Local', true),
];

export const BREEDS_BY_ID: Readonly<Record<string, Breed>> = Object.fromEntries(
  BREEDS.map((b) => [b.id, b]),
);

/* ------------------------------------------------------------------ *
 * Tana River County
 * ------------------------------------------------------------------ */

const COUNTY_ID = id('10c0', 1);

const subCounty = (n: number, name: string): Location => ({
  id: id('10c0', n),
  parentId: COUNTY_ID,
  level: 'SUB_COUNTY',
  name,
  centroid: null,
});

const ward = (n: number, parent: number, name: string, lat: number, lng: number): Location => ({
  id: id('10c0', n),
  parentId: id('10c0', parent),
  level: 'WARD',
  name,
  centroid: { latitude: lat, longitude: lng },
});

/** The three sub-counties and their wards, as gazetted. */
export const LOCATIONS: readonly Location[] = [
  {
    id: COUNTY_ID,
    parentId: null,
    level: 'COUNTY',
    name: 'Tana River',
    centroid: { latitude: -1.5, longitude: 39.8 },
  },

  subCounty(10, 'Galole'),
  subCounty(20, 'Garsen'),
  subCounty(30, 'Bura'),

  ward(11, 10, 'Kinakomba', -1.6208, 40.0361),
  ward(12, 10, 'Mikinduni', -1.7439, 40.0847),
  ward(13, 10, 'Chewani', -1.8564, 40.1122),
  ward(14, 10, 'Wayu', -1.4092, 39.9218),

  ward(21, 20, 'Kipini East', -2.5231, 40.5289),
  ward(22, 20, 'Garsen South', -2.4008, 40.2117),
  ward(23, 20, 'Garsen Central', -2.2711, 40.1189),
  ward(24, 20, 'Garsen West', -2.1894, 39.9436),
  ward(25, 20, 'Kipini West', -2.4772, 40.3608),

  ward(31, 30, 'Chewele', -1.1247, 39.8503),
  ward(32, 30, 'Hirimani', -1.0619, 39.9781),
  ward(33, 30, 'Bangale', -0.9403, 39.6842),
  ward(34, 30, 'Sala', -0.7128, 39.4017),
  ward(35, 30, 'Madogo', -0.4736, 39.2311),
];

export const LOCATIONS_BY_ID: Readonly<Record<string, Location>> = Object.fromEntries(
  LOCATIONS.map((l) => [l.id, l]),
);

/** Wards only, for pickers and filters. */
export const WARDS: readonly Location[] = LOCATIONS.filter((l) => l.level === 'WARD');

export function wardName(locationId: Uuid | null): string | null {
  if (locationId === null) return null;
  return LOCATIONS_BY_ID[locationId]?.name ?? null;
}

/** Resolve a ward to its full `County / Sub-county / Ward` ancestry. */
export function locationPathFor(locationId: Uuid | null) {
  if (locationId === null) return null;
  const ward = LOCATIONS_BY_ID[locationId];
  if (ward === undefined) return null;

  const sub = ward.parentId === null ? undefined : LOCATIONS_BY_ID[ward.parentId];
  return {
    county: 'Tana River',
    subCounty: sub?.name ?? null,
    ward: ward.name,
    village: null,
  };
}

export const WARD_IDS = WARDS.map((w) => w.id);

/**
 * Wards sharing a sub-county with the given one.
 *
 * Used to keep a generated herd geographically plausible. Ordering the ward
 * list and taking neighbours by index does not work: it happily pairs Kipini
 * West in Garsen with Chewele in Bura, which are roughly 150km apart.
 */
export function wardsInSameSubCounty(wardId: Uuid): readonly Uuid[] {
  const ward = LOCATIONS_BY_ID[wardId];
  if (ward?.parentId == null) return WARD_IDS;

  const siblings = WARDS.filter((w) => w.parentId === ward.parentId).map((w) => w.id);
  return siblings.length > 0 ? siblings : WARD_IDS;
}
