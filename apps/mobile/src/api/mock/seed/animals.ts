/**
 * A believable herd.
 *
 * Generated from a fixed seed rather than hand-written, so there is enough
 * volume for lists to scroll and filters to matter, while staying identical on
 * every launch -- a demo that reshuffles itself is impossible to talk through.
 *
 * Distribution is deliberately uneven: mostly goats, fewer cattle, a handful of
 * camels, which is what a Tana River herd actually looks like. Statuses are
 * weighted so most animals are simply registered or verified, with a realistic
 * minority for sale, sold, in transit or flagged.
 */

import { BREEDS, SPECIES_BY_KEY, WARD_IDS, wardName, wardsInSameSubCounty } from './reference';
import {
  AnimalSex,
  AnimalStatus,
  VerificationStatus,
  formatAnimalCode,
  type AnimalSummary,
  type Uuid,
} from '@bura/core';

/**
 * Mulberry32 -- a small deterministic PRNG.
 *
 * `Math.random()` would give different data every launch, which makes a bug
 * impossible to reproduce and a walkthrough impossible to rehearse.
 */
function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(random: () => number, items: readonly T[]): T {
  return items[Math.floor(random() * items.length)] as T;
}

/** Weighted pick, so status distribution looks like a real herd. */
function weighted<T>(random: () => number, entries: readonly (readonly [T, number])[]): T {
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  let roll = random() * total;
  for (const [value, weight] of entries) {
    roll -= weight;
    if (roll <= 0) return value;
  }
  return entries[0]?.[0] as T;
}

const COLOURS = [
  'Fawn with white belly',
  'Dark red',
  'White and black patches',
  'Light grey',
  'Brown with white face',
  'Black',
  'Roan',
  'Tan with dark legs',
  'White',
  'Brindle',
];

const MARKS = [
  'Notch on left ear',
  'White star on forehead',
  'Scar on right flank',
  'Broken left horn',
  'Docked tail',
  'White sock on hind leg',
  null,
  null,
];

const SPECIES_WEIGHTS = [
  ['GOAT', 46],
  ['CATTLE', 28],
  ['SHEEP', 16],
  ['CAMEL', 7],
  ['DONKEY', 3],
] as const;

const STATUS_WEIGHTS = [
  [AnimalStatus.VERIFIED, 38],
  [AnimalStatus.REGISTERED, 24],
  [AnimalStatus.AVAILABLE_FOR_SALE, 16],
  [AnimalStatus.OFFER_PENDING, 5],
  [AnimalStatus.SOLD, 7],
  [AnimalStatus.IN_TRANSIT, 3],
  [AnimalStatus.RECEIVED, 2],
  [AnimalStatus.PROCESSED, 3],
  [AnimalStatus.FLAGGED, 1],
  [AnimalStatus.DECEASED, 1],
] as const;

/** Typical mature live weight, used to keep generated weights plausible. */
const WEIGHT_RANGE: Readonly<Record<string, readonly [number, number]>> = {
  CATTLE: [180, 420],
  GOAT: [18, 46],
  SHEEP: [22, 52],
  CAMEL: [320, 620],
  DONKEY: [90, 180],
};

const AGE_RANGE: Readonly<Record<string, readonly [number, number]>> = {
  CATTLE: [8, 96],
  GOAT: [4, 60],
  SHEEP: [4, 60],
  CAMEL: [12, 144],
  DONKEY: [12, 120],
};

export interface SeededAnimal extends AnimalSummary {
  readonly ownerId: Uuid;
  readonly locationId: Uuid;
  readonly colourMarkings: string;
  readonly distinguishingFeatures: string | null;
  readonly registeredAt: string;
  readonly askingPrice: number | null;
}

/** Indicative price per kg by species, used to price listings sensibly. */
const PRICE_PER_KG: Readonly<Record<string, number>> = {
  CATTLE: 260,
  GOAT: 420,
  SHEEP: 400,
  CAMEL: 220,
  DONKEY: 130,
};

function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}

/**
 * Build `count` animals owned by `ownerId`.
 *
 * `startSequence` continues the per-species counters so codes never collide
 * across owners, mirroring the PostgreSQL sequence the real system uses.
 */
export function generateAnimals(
  ownerId: Uuid,
  count: number,
  seed: number,
  counters: Record<string, number>,
  /**
   * The owner's home ward. A herd stays near the homestead: most animals are
   * in that ward, a few in neighbouring ones for grazing. Scattering a
   * smallholder's goats across the whole county — Kipini East is ~150km from
   * Chewele — looks obviously wrong to anyone who knows Tana River.
   */
  homeWardId?: Uuid,
): SeededAnimal[] {
  const random = rng(seed);
  const animals: SeededAnimal[] = [];

  // Grazing stays within the sub-county. Neighbours-by-list-index looked fine
  // until it put a Chewele farmer's goats in Kipini West, 150km away.
  const nearbyWards: readonly Uuid[] =
    homeWardId === undefined ? WARD_IDS : wardsInSameSubCounty(homeWardId);

  for (let i = 0; i < count; i += 1) {
    const speciesKey = weighted(random, SPECIES_WEIGHTS);
    const species = SPECIES_BY_KEY[speciesKey];
    if (species === undefined) continue;

    counters[speciesKey] = (counters[speciesKey] ?? 0) + 1;
    const code = formatAnimalCode(
      speciesKey as Parameters<typeof formatAnimalCode>[0],
      counters[speciesKey] as number,
    );

    const breeds = BREEDS.filter((b) => b.speciesId === species.id);
    const chosenBreed = pick(random, breeds);

    const [minAge, maxAge] = AGE_RANGE[speciesKey] ?? [6, 60];
    const ageMonths = Math.floor(minAge + random() * (maxAge - minAge));

    const [minW, maxW] = WEIGHT_RANGE[speciesKey] ?? [20, 60];
    // Younger animals weigh less: scale toward the bottom of the range.
    const maturity = Math.min(ageMonths / (maxAge * 0.6), 1);
    const weightKg = Math.round(minW + (maxW - minW) * (0.35 + 0.65 * maturity) * (0.85 + random() * 0.3));

    const status = weighted(random, STATUS_WEIGHTS);
    const sex = weighted(random, [
      [AnimalSex.FEMALE, 62],
      [AnimalSex.MALE, 26],
      [AnimalSex.CASTRATED_MALE, 12],
    ] as const);

    const verified =
      status === AnimalStatus.REGISTERED
        ? random() < 0.25
          ? VerificationStatus.PENDING
          : VerificationStatus.UNVERIFIED
        : VerificationStatus.VERIFIED;

    // Most of the herd sits in the home ward; the rest graze next door.
    const locationId =
      homeWardId !== undefined && random() < 0.7 ? homeWardId : pick(random, nearbyWards);

    const forSale =
      status === AnimalStatus.AVAILABLE_FOR_SALE || status === AnimalStatus.OFFER_PENDING;

    const daysAgo = Math.floor(random() * 300) + 5;
    const registeredAt = new Date(
      Date.UTC(2026, 8, 9) - daysAgo * 86_400_000,
    ).toISOString();

    animals.push({
      id: `an1ma1-0000-4000-8000-${String(seed * 1000 + i).padStart(12, '0')}` as Uuid,
      code,
      ownerId,
      speciesKey,
      breedName: chosenBreed?.name ?? null,
      sex,
      status,
      verificationStatus: verified,
      estimatedAgeMonths: ageMonths,
      weightKg,
      primaryPhotoUrl: null,
      wardName: wardName(locationId),
      locationId,
      colourMarkings: pick(random, COLOURS),
      distinguishingFeatures: pick(random, MARKS),
      registeredAt,
      askingPrice: forSale
        ? roundTo(weightKg * (PRICE_PER_KG[speciesKey] ?? 300) * (0.9 + random() * 0.25), 500)
        : null,
    });
  }

  return animals;
}
