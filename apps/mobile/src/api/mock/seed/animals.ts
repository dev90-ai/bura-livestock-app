/**
 * The demo herd.
 *
 * Eight animals, written out by hand rather than generated. An earlier version
 * produced 55 from a seeded PRNG, which gave lists enough volume to scroll but
 * made every screen noisy and impossible to talk through — a presenter cannot
 * point at a row and say what it is when there are forty of them.
 *
 * The set is small on purpose, and each animal is here to carry a specific
 * screen. Change a `status` and you move an animal between screens, so read the
 * table below before editing one:
 *
 *   owner      code         status               feeds
 *   ---------  -----------  -------------------  ------------------------------
 *   Ahmed      COW-000001   AVAILABLE_FOR_SALE   marketplace, farmer listings
 *   Ahmed      GOT-000001   AVAILABLE_FOR_SALE   marketplace, farmer listings
 *   Ahmed      SHP-000001   OFFER_PENDING        offers, farmer sales
 *   Ahmed      GOT-000002   SOLD                 farmer sales, trader purchases
 *   Amina      CML-000001   REGISTERED/PENDING   vet inspection queue
 *   Amina      GOT-000003   IN_TRANSIT           processor intake
 *   Fatuma     COW-000002   RECEIVED             processing floor
 *   Fatuma     SHP-000002   PROCESSED            meat batches
 *
 * Ownership follows the trade: once an animal is sold it belongs to the buyer,
 * which is why the trader and the processor own stock here rather than the
 * farmer owning all of it.
 */

import { wardName } from './reference';
import { uid } from './users';
import {
  AnimalSex,
  AnimalStatus,
  VerificationStatus,
  formatAnimalCode,
  type AnimalSummary,
  type Uuid,
} from '@bura/core';

export interface SeededAnimal extends AnimalSummary {
  readonly ownerId: Uuid;
  readonly locationId: Uuid;
  readonly colourMarkings: string;
  readonly distinguishingFeatures: string | null;
  readonly registeredAt: string;
  readonly askingPrice: number | null;
}

/** Chewele — Ahmed's ward. */
const CHEWELE = '10c00000-0000-4000-8000-000000000031' as Uuid;
/** Hirimani — where the trader and the abattoir operate. */
const HIRIMANI = '10c00000-0000-4000-8000-000000000032' as Uuid;

/** Owners, by their fixture id. */
const AHMED = uid(1);
const AMINA = uid(3);
const FATUMA = uid(6);

/**
 * One animal.
 *
 * `n` only has to be unique — it forms the UUID and keeps ids stable across
 * reloads so a screenshot taken today still matches tomorrow.
 */
function animal(
  n: number,
  speciesKey: 'CATTLE' | 'GOAT' | 'SHEEP' | 'CAMEL' | 'DONKEY',
  sequence: number,
  fields: Omit<SeededAnimal, 'id' | 'code' | 'speciesKey' | 'wardName'>,
): SeededAnimal {
  return {
    id: `an1ma100-0000-4000-8000-${String(n).padStart(12, '0')}` as Uuid,
    code: formatAnimalCode(speciesKey, sequence),
    speciesKey,
    wardName: wardName(fields.locationId),
    ...fields,
  };
}

export const SEEDED_ANIMALS: readonly SeededAnimal[] = [
  /* ----------------- Ahmed Hassan — farmer ----------------- */
  animal(1, 'CATTLE', 1, {
    ownerId: AHMED,
    breedName: 'Orma Boran',
    sex: AnimalSex.FEMALE,
    status: AnimalStatus.AVAILABLE_FOR_SALE,
    verificationStatus: VerificationStatus.VERIFIED,
    estimatedAgeMonths: 46,
    weightKg: 376,
    primaryPhotoUrl: null,
    locationId: CHEWELE,
    colourMarkings: 'Fawn with white belly',
    distinguishingFeatures: 'White star on forehead',
    registeredAt: '2026-04-18T07:30:00.000Z',
    askingPrice: 89_000,
  }),
  animal(2, 'GOAT', 1, {
    ownerId: AHMED,
    breedName: 'Galla',
    sex: AnimalSex.MALE,
    status: AnimalStatus.AVAILABLE_FOR_SALE,
    verificationStatus: VerificationStatus.VERIFIED,
    estimatedAgeMonths: 32,
    weightKg: 41,
    primaryPhotoUrl: null,
    locationId: CHEWELE,
    colourMarkings: 'White with brown head',
    distinguishingFeatures: 'Notch on left ear',
    registeredAt: '2026-05-02T06:15:00.000Z',
    askingPrice: 17_500,
  }),
  animal(3, 'SHEEP', 1, {
    ownerId: AHMED,
    breedName: 'Red Maasai',
    sex: AnimalSex.FEMALE,
    status: AnimalStatus.OFFER_PENDING,
    verificationStatus: VerificationStatus.VERIFIED,
    estimatedAgeMonths: 19,
    weightKg: 44,
    primaryPhotoUrl: null,
    locationId: CHEWELE,
    colourMarkings: 'Dark red',
    distinguishingFeatures: null,
    registeredAt: '2026-06-11T08:05:00.000Z',
    askingPrice: 20_000,
  }),
  animal(4, 'GOAT', 2, {
    ownerId: AHMED,
    breedName: 'Small East African',
    sex: AnimalSex.CASTRATED_MALE,
    status: AnimalStatus.SOLD,
    verificationStatus: VerificationStatus.VERIFIED,
    estimatedAgeMonths: 28,
    weightKg: 38,
    primaryPhotoUrl: null,
    locationId: CHEWELE,
    colourMarkings: 'Black with white patches',
    distinguishingFeatures: 'Docked tail',
    registeredAt: '2026-03-27T09:40:00.000Z',
    askingPrice: null,
  }),

  /* ----------------- Amina Salim — trader ----------------- */
  animal(5, 'CAMEL', 1, {
    ownerId: AMINA,
    breedName: 'Somali',
    sex: AnimalSex.MALE,
    // Bought at market and awaiting the movement-permit inspection before it
    // can travel — which is what puts it in the veterinary queue.
    status: AnimalStatus.REGISTERED,
    verificationStatus: VerificationStatus.PENDING,
    estimatedAgeMonths: 61,
    weightKg: 448,
    primaryPhotoUrl: null,
    locationId: HIRIMANI,
    colourMarkings: 'Light grey',
    distinguishingFeatures: 'Scar on right flank',
    registeredAt: '2026-08-22T11:20:00.000Z',
    askingPrice: null,
  }),
  animal(6, 'GOAT', 3, {
    ownerId: AMINA,
    breedName: 'Galla',
    sex: AnimalSex.FEMALE,
    status: AnimalStatus.IN_TRANSIT,
    verificationStatus: VerificationStatus.VERIFIED,
    estimatedAgeMonths: 24,
    weightKg: 36,
    primaryPhotoUrl: null,
    locationId: HIRIMANI,
    colourMarkings: 'Tan with dark legs',
    distinguishingFeatures: null,
    registeredAt: '2026-07-09T07:00:00.000Z',
    askingPrice: null,
  }),

  /* ----------------- Fatuma Noor — processor ----------------- */
  animal(7, 'CATTLE', 2, {
    ownerId: FATUMA,
    breedName: 'Sahiwal',
    sex: AnimalSex.MALE,
    status: AnimalStatus.RECEIVED,
    verificationStatus: VerificationStatus.VERIFIED,
    estimatedAgeMonths: 53,
    weightKg: 386,
    primaryPhotoUrl: null,
    locationId: HIRIMANI,
    colourMarkings: 'Roan',
    distinguishingFeatures: 'Broken left horn',
    registeredAt: '2026-02-14T10:10:00.000Z',
    askingPrice: null,
  }),
  animal(8, 'SHEEP', 2, {
    ownerId: FATUMA,
    breedName: 'Dorper cross',
    sex: AnimalSex.CASTRATED_MALE,
    status: AnimalStatus.PROCESSED,
    verificationStatus: VerificationStatus.VERIFIED,
    estimatedAgeMonths: 22,
    weightKg: 47,
    primaryPhotoUrl: null,
    locationId: HIRIMANI,
    colourMarkings: 'White and black patches',
    distinguishingFeatures: null,
    registeredAt: '2026-01-30T06:45:00.000Z',
    askingPrice: null,
  }),
];

/**
 * The highest sequence issued per species.
 *
 * `registerAnimal` continues from here so a newly registered animal never
 * collides with a seeded code, mirroring the PostgreSQL sequence the real
 * system uses.
 */
export const SEEDED_COUNTERS: Record<string, number> = SEEDED_ANIMALS.reduce<
  Record<string, number>
>((counters, a) => {
  const sequence = Number.parseInt(a.code.slice(a.code.indexOf('-') + 1), 10);
  counters[a.speciesKey] = Math.max(counters[a.speciesKey] ?? 0, sequence);
  return counters;
}, {});
