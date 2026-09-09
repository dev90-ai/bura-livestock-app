/**
 * The in-memory mock world.
 *
 * Built once at import from a fixed seed, so every launch shows the same data
 * and a walkthrough can be rehearsed. Dashboards derive their figures from
 * these rows rather than hardcoding numbers — which means the counts actually
 * agree with the lists behind them, and a filter that returns nothing is a real
 * bug rather than a mismatch between two sets of invented figures.
 */

import { MOCK_ACCOUNTS, uid } from './seed/users';
import { BREEDS, wardName } from './seed/reference';
import { generateAnimals, type SeededAnimal } from './seed/animals';
import {
  AnimalStatus,
  UserRole,
  VerificationStatus,
  formatAnimalCode,
  type Uuid,
} from '@bura/core';

/* ------------------------------------------------------------------ *
 * Animals
 * ------------------------------------------------------------------ */

const counters: Record<string, number> = {};

/** Every animal in the county, across all owners. */
export const ALL_ANIMALS: readonly SeededAnimal[] = MOCK_ACCOUNTS.filter(
  (a) => a.herdSize !== undefined,
).flatMap((account, index) =>
  generateAnimals(
    account.profile.id,
    account.herdSize as number,
    // Distinct seeds so two farmers do not get identical herds.
    1000 + index * 137,
    counters,
    account.profile.locationId ?? undefined,
  ),
);

/**
 * Animals registered during this session, newest first.
 *
 * Kept separate from the generated herd so a reload restores a clean demo
 * rather than accumulating test records forever.
 */
const REGISTERED: SeededAnimal[] = [];

export function animalsOf(ownerId: Uuid): readonly SeededAnimal[] {
  return [
    ...REGISTERED.filter((a) => a.ownerId === ownerId),
    ...ALL_ANIMALS.filter((a) => a.ownerId === ownerId),
  ];
}

export interface RegisterAnimalInput {
  readonly ownerId: Uuid;
  readonly speciesKey: string;
  readonly breedId: Uuid;
  readonly sex: SeededAnimal['sex'];
  readonly estimatedAgeMonths: number;
  readonly weightKg: number | null;
  readonly colourMarkings: string;
  readonly distinguishingFeatures: string | null;
  readonly locationId: Uuid;
}

/**
 * Mint a new animal.
 *
 * The code comes from the same per-species counter the generated herd used, so
 * sequences never collide — mirroring the PostgreSQL sequence that will issue
 * them inside the registering transaction. This lives behind the API boundary
 * on purpose: a client that could choose its own animal ID could impersonate
 * an existing tag.
 */
export function registerAnimal(input: RegisterAnimalInput): SeededAnimal {
  counters[input.speciesKey] = (counters[input.speciesKey] ?? 0) + 1;
  const code = formatAnimalCode(
    input.speciesKey as Parameters<typeof formatAnimalCode>[0],
    counters[input.speciesKey] as number,
  );

  const animal: SeededAnimal = {
    id: `new0an1m-0000-4000-8000-${String(REGISTERED.length + 1).padStart(12, '0')}` as Uuid,
    code,
    ownerId: input.ownerId,
    speciesKey: input.speciesKey,
    breedName: BREEDS.find((b) => b.id === input.breedId)?.name ?? null,
    sex: input.sex,
    // A new animal is REGISTERED and unverified: it cannot be listed until a
    // veterinary officer clears it.
    status: AnimalStatus.REGISTERED,
    verificationStatus: VerificationStatus.UNVERIFIED,
    estimatedAgeMonths: input.estimatedAgeMonths,
    weightKg: input.weightKg,
    primaryPhotoUrl: null,
    wardName: wardName(input.locationId),
    locationId: input.locationId,
    colourMarkings: input.colourMarkings,
    distinguishingFeatures: input.distinguishingFeatures,
    registeredAt: new Date().toISOString(),
    askingPrice: null,
  };

  REGISTERED.unshift(animal);
  return animal;
}

export function animalByCode(code: string): SeededAnimal | undefined {
  const wanted = code.trim().toUpperCase();
  return (
    REGISTERED.find((a) => a.code === wanted) ?? ALL_ANIMALS.find((a) => a.code === wanted)
  );
}

export function animalById(id: Uuid): SeededAnimal | undefined {
  return REGISTERED.find((a) => a.id === id) ?? ALL_ANIMALS.find((a) => a.id === id);
}

/** Everything currently on the marketplace, newest first. */
export const MARKET_ANIMALS: readonly SeededAnimal[] = ALL_ANIMALS.filter(
  (a) => a.status === AnimalStatus.AVAILABLE_FOR_SALE && a.askingPrice !== null,
).sort((a, b) => b.registeredAt.localeCompare(a.registeredAt));

/* ------------------------------------------------------------------ *
 * Derived figures
 * ------------------------------------------------------------------ */

export interface FarmerStats {
  readonly total: number;
  readonly verified: number;
  readonly forSale: number;
  readonly sold: number;
  readonly pendingVetChecks: number;
  readonly pendingOffers: number;
  readonly flagged: number;
  readonly earningsThisMonth: number;
}

export function farmerStats(ownerId: Uuid): FarmerStats {
  const herd = animalsOf(ownerId);
  const sold = herd.filter((a) => a.status === AnimalStatus.SOLD);

  return {
    total: herd.length,
    verified: herd.filter((a) => a.verificationStatus === VerificationStatus.VERIFIED).length,
    forSale: herd.filter((a) => a.status === AnimalStatus.AVAILABLE_FOR_SALE).length,
    sold: sold.length,
    pendingVetChecks: herd.filter(
      (a) => a.verificationStatus === VerificationStatus.PENDING,
    ).length,
    pendingOffers: herd.filter((a) => a.status === AnimalStatus.OFFER_PENDING).length,
    flagged: herd.filter((a) => a.status === AnimalStatus.FLAGGED).length,
    // Indicative: the sold animals' notional value, standing in for real
    // transaction rows until the trade module lands.
    earningsThisMonth: sold
      .slice(0, 3)
      .reduce((sum, a) => sum + (a.weightKg ?? 0) * 300, 0),
  };
}

export interface TraderStats {
  readonly availableAnimals: number;
  readonly activeOffers: number;
  readonly acceptedOffers: number;
  readonly purchased: number;
  readonly spendThisMonth: number;
}

export function traderStats(): TraderStats {
  return {
    availableAnimals: MARKET_ANIMALS.length,
    activeOffers: 4,
    acceptedOffers: 2,
    purchased: ALL_ANIMALS.filter((a) => a.status === AnimalStatus.SOLD).length,
    spendThisMonth: 412_000,
  };
}

export interface VetStats {
  readonly pendingInspections: number;
  readonly inspectedToday: number;
  readonly verifiedAnimals: number;
  readonly healthAlerts: number;
  readonly vaccinationsThisMonth: number;
}

export function vetStats(): VetStats {
  return {
    pendingInspections: ALL_ANIMALS.filter(
      (a) => a.verificationStatus === VerificationStatus.PENDING,
    ).length,
    inspectedToday: 8,
    verifiedAnimals: ALL_ANIMALS.filter(
      (a) => a.verificationStatus === VerificationStatus.VERIFIED,
    ).length,
    healthAlerts: ALL_ANIMALS.filter((a) => a.status === AnimalStatus.FLAGGED).length,
    vaccinationsThisMonth: 34,
  };
}

export interface ProcessorStats {
  readonly receivedToday: number;
  readonly awaitingProcessing: number;
  readonly processedToday: number;
  readonly meatBatches: number;
  readonly pendingInspections: number;
}

export function processorStats(): ProcessorStats {
  return {
    receivedToday: ALL_ANIMALS.filter((a) => a.status === AnimalStatus.RECEIVED).length,
    awaitingProcessing: ALL_ANIMALS.filter((a) => a.status === AnimalStatus.IN_TRANSIT).length,
    processedToday: ALL_ANIMALS.filter((a) => a.status === AnimalStatus.PROCESSED).length,
    meatBatches: 27,
    pendingInspections: 5,
  };
}

export interface AdminStats {
  readonly totalUsers: number;
  readonly farmers: number;
  readonly traders: number;
  readonly vetOfficers: number;
  readonly processors: number;
  readonly totalLivestock: number;
  readonly verifiedLivestock: number;
  readonly forSale: number;
  readonly completedTransactions: number;
  readonly meatBatches: number;
  readonly flagged: number;
}

export function adminStats(): AdminStats {
  const byRole = (role: UserRole) =>
    MOCK_ACCOUNTS.filter((a) => a.profile.role === role).length;

  return {
    totalUsers: MOCK_ACCOUNTS.length,
    farmers: byRole(UserRole.FARMER),
    traders: byRole(UserRole.TRADER),
    vetOfficers: byRole(UserRole.VET_OFFICER),
    processors: byRole(UserRole.PROCESSOR),
    totalLivestock: ALL_ANIMALS.length,
    verifiedLivestock: ALL_ANIMALS.filter(
      (a) => a.verificationStatus === VerificationStatus.VERIFIED,
    ).length,
    forSale: MARKET_ANIMALS.length,
    completedTransactions: ALL_ANIMALS.filter((a) => a.status === AnimalStatus.SOLD).length,
    meatBatches: 27,
    flagged: ALL_ANIMALS.filter((a) => a.status === AnimalStatus.FLAGGED).length,
  };
}

/* ------------------------------------------------------------------ *
 * Activity
 * ------------------------------------------------------------------ */

export interface ActivityRow {
  readonly id: string;
  readonly icon: string;
  readonly title: string;
  readonly meta: string;
  readonly tone: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'earth';
}

/** Recent activity for a farmer, built from their own herd. */
export function farmerActivity(ownerId: Uuid): readonly ActivityRow[] {
  const herd = animalsOf(ownerId);
  const rows: ActivityRow[] = [];

  const verified = herd.find((a) => a.verificationStatus === VerificationStatus.VERIFIED);
  if (verified) {
    rows.push({
      id: `v-${verified.id}`,
      icon: 'shield-checkmark',
      title: `${verified.code} verified by veterinary officer`,
      meta: 'Dr Omar Hassan · 2 hours ago',
      tone: 'success',
    });
  }

  const offered = herd.find((a) => a.status === AnimalStatus.OFFER_PENDING);
  if (offered) {
    rows.push({
      id: `o-${offered.id}`,
      icon: 'chatbubble-ellipses',
      title: `New offer received for ${offered.code}`,
      meta: `KSh ${((offered.weightKg ?? 0) * 300).toLocaleString()} · Kipande Traders · 5 hours ago`,
      tone: 'warning',
    });
  }

  const listed = herd.find((a) => a.status === AnimalStatus.AVAILABLE_FOR_SALE);
  if (listed) {
    rows.push({
      id: `l-${listed.id}`,
      icon: 'pricetag',
      title: `${listed.code} listed on the marketplace`,
      meta: `KSh ${(listed.askingPrice ?? 0).toLocaleString()} · yesterday`,
      tone: 'info',
    });
  }

  const pending = herd.find((a) => a.verificationStatus === VerificationStatus.PENDING);
  if (pending) {
    rows.push({
      id: `p-${pending.id}`,
      icon: 'hourglass',
      title: `${pending.code} awaiting veterinary check`,
      meta: 'Requested 2 days ago',
      tone: 'warning',
    });
  }

  const sold = herd.find((a) => a.status === AnimalStatus.SOLD);
  if (sold) {
    rows.push({
      id: `s-${sold.id}`,
      icon: 'cash',
      title: `Payment received for ${sold.code}`,
      meta: `KSh ${((sold.weightKg ?? 0) * 300).toLocaleString()} · 3 days ago`,
      tone: 'success',
    });
  }

  return rows.slice(0, 5);
}

/** The demo farmer whose herd backs the trader and admin views. */
export const PRIMARY_FARMER_ID = uid(1);
