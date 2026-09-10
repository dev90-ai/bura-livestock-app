/**
 * Operational records derived from the seeded herd.
 *
 * Offers, inspections, meat batches and the audit log all hang off animals
 * that already exist, so the figures on one screen agree with the rows on
 * another: an animal shown as OFFER_PENDING has a matching offer, an animal
 * shown as PROCESSED has a batch.
 *
 * Deterministic, like the herd itself — no `Math.random()`, so a walkthrough
 * can be rehearsed.
 */

import { ALL_ANIMALS, animalsOf } from './db';
import { MOCK_ACCOUNTS, uid } from './seed/users';
import type { SeededAnimal } from './seed/animals';
import {
  AccountStatus,
  AnimalStatus,
  OfferStatus,
  TransactionStatus,
  UserRole,
  VerificationStatus,
  formatMeatBatchCode,
  type Uuid,
} from '@bura/core';

/* ------------------------------------------------------------------ *
 * Users
 * ------------------------------------------------------------------ */

export interface UserRow {
  readonly id: Uuid;
  readonly name: string;
  readonly role: UserRole;
  readonly subtitle: string;
  readonly phone: string;
  readonly email: string | null;
  readonly ward: string | null;
  readonly status: AccountStatus;
  readonly verification: VerificationStatus;
  readonly joined: string;
  readonly animalCount: number;
  readonly transactions: number;
}

export const USERS: readonly UserRow[] = MOCK_ACCOUNTS.map((account) => {
  const p = account.profile;
  return {
    id: p.id,
    name: p.fullName,
    role: p.role,
    subtitle:
      account.business?.businessName ??
      (account.vet === undefined
        ? account.farmer === undefined
          ? 'Tana River County'
          : `${account.farmer.declaredHerdSize ?? 0} animals`
        : // The registration number already carries its own "KVB/" prefix.
          `Reg. ${account.vet.registrationNumber}`),
    phone: p.phone,
    email: p.email,
    ward: p.locationPath?.ward ?? null,
    status: p.accountStatus,
    verification: p.verificationStatus,
    joined: p.createdAt,
    animalCount: animalsOf(p.id).length,
    transactions: p.completedTransactions,
  };
});

export function userById(id: Uuid): UserRow | undefined {
  return USERS.find((u) => u.id === id);
}

/**
 * Accounts awaiting county review.
 *
 * An unverified buyer can browse but not transact above a ceiling, so this
 * queue is the thing standing between them and the marketplace.
 */
export const VERIFICATION_QUEUE: readonly UserRow[] = USERS.filter(
  (u) => u.verification === VerificationStatus.PENDING,
);

/* ------------------------------------------------------------------ *
 * Offers and sales
 * ------------------------------------------------------------------ */

export interface OfferRow {
  readonly id: string;
  readonly animal: SeededAnimal;
  readonly buyerId: Uuid;
  readonly buyerName: string;
  readonly sellerId: Uuid;
  readonly sellerName: string;
  readonly amount: number;
  readonly askingPrice: number;
  readonly status: OfferStatus;
  readonly whenLabel: string;
}

const BUYERS = USERS.filter((u) => u.role === UserRole.TRADER);

function sellerName(ownerId: Uuid): string {
  return USERS.find((u) => u.id === ownerId)?.name ?? 'Unknown';
}

/** One offer per animal currently under negotiation. */
export const OFFERS: readonly OfferRow[] = ALL_ANIMALS.filter(
  (a) => a.status === AnimalStatus.OFFER_PENDING,
).map((animal, index) => {
  const buyer = BUYERS[index % Math.max(BUYERS.length, 1)];
  const asking = animal.askingPrice ?? (animal.weightKg ?? 0) * 300;
  // Buyers open below the asking price; the gap is what gets negotiated.
  const amount = Math.round((asking * (0.86 + (index % 4) * 0.03)) / 500) * 500;

  return {
    id: `offer-${animal.id}`,
    animal,
    buyerId: buyer?.id ?? uid(3),
    buyerName: buyer?.name ?? 'Kipande Traders',
    sellerId: animal.ownerId,
    sellerName: sellerName(animal.ownerId),
    amount,
    askingPrice: asking,
    status: index % 5 === 0 ? OfferStatus.COUNTERED : OfferStatus.PENDING,
    whenLabel: index === 0 ? '5 hours ago' : `${index + 1} days ago`,
  };
});

export interface SaleRow {
  readonly id: string;
  readonly animal: SeededAnimal;
  readonly counterpartyName: string;
  readonly amount: number;
  readonly status: TransactionStatus;
  readonly whenLabel: string;
}

/**
 * Statuses that mean an animal has been sold, whatever stage it has since
 * reached. Typed as the wide union so `includes` accepts any AnimalStatus
 * rather than narrowing to these four literals.
 */
const SOLD_STATUSES: readonly AnimalStatus[] = [
  AnimalStatus.SOLD,
  AnimalStatus.IN_TRANSIT,
  AnimalStatus.RECEIVED,
  AnimalStatus.PROCESSED,
];

/** Completed and in-flight sales, from animals past the offer stage. */
export const SALES: readonly SaleRow[] = ALL_ANIMALS.filter((a) =>
  SOLD_STATUSES.includes(a.status),
).map((animal, index) => {
  const buyer = BUYERS[index % Math.max(BUYERS.length, 1)];
  return {
    id: `sale-${animal.id}`,
    animal,
    counterpartyName: buyer?.name ?? 'Kipande Traders',
    amount: Math.round(((animal.weightKg ?? 0) * 300) / 500) * 500,
    status:
      animal.status === AnimalStatus.SOLD
        ? TransactionStatus.COMPLETED
        : animal.status === AnimalStatus.IN_TRANSIT
          ? TransactionStatus.IN_TRANSIT
          : TransactionStatus.RECEIVED_BY_PROCESSOR,
    whenLabel: `${index + 2} days ago`,
  };
});

export function salesOf(ownerId: Uuid): readonly SaleRow[] {
  return SALES.filter((s) => s.animal.ownerId === ownerId);
}

export function offersFor(ownerId: Uuid): readonly OfferRow[] {
  return OFFERS.filter((o) => o.sellerId === ownerId);
}

/* ------------------------------------------------------------------ *
 * Veterinary inspections
 * ------------------------------------------------------------------ */

export const InspectionState = {
  REQUESTED: 'REQUESTED',
  SCHEDULED: 'SCHEDULED',
  COMPLETED: 'COMPLETED',
  REJECTED: 'REJECTED',
} as const;
export type InspectionState = (typeof InspectionState)[keyof typeof InspectionState];

export interface InspectionRow {
  readonly id: string;
  readonly animal: SeededAnimal;
  readonly farmerName: string;
  readonly state: InspectionState;
  readonly whenLabel: string;
  readonly note: string | null;
}

export const INSPECTIONS: readonly InspectionRow[] = ALL_ANIMALS.filter(
  (a) =>
    a.verificationStatus === VerificationStatus.PENDING ||
    a.verificationStatus === VerificationStatus.VERIFIED ||
    a.status === AnimalStatus.FLAGGED,
)
  .slice(0, 40)
  .map((animal, index) => {
    const state =
      animal.status === AnimalStatus.FLAGGED
        ? InspectionState.REJECTED
        : animal.verificationStatus === VerificationStatus.PENDING
          ? index % 3 === 0
            ? InspectionState.SCHEDULED
            : InspectionState.REQUESTED
          : InspectionState.COMPLETED;

    return {
      id: `insp-${animal.id}`,
      animal,
      farmerName: sellerName(animal.ownerId),
      state,
      whenLabel:
        state === InspectionState.COMPLETED
          ? `${index + 1} days ago`
          : state === InspectionState.SCHEDULED
            ? 'Tomorrow'
            : `Requested ${index + 1} days ago`,
      note:
        state === InspectionState.REJECTED
          ? 'Not cleared — suspected lumpy skin disease, under observation'
          : null,
    };
  });

/* ------------------------------------------------------------------ *
 * Processing and meat batches
 * ------------------------------------------------------------------ */

export const ProcessingStage = {
  AWAITING: 'AWAITING',
  INSPECTED: 'INSPECTED',
  SLAUGHTERED: 'SLAUGHTERED',
  COMPLETED: 'COMPLETED',
} as const;
export type ProcessingStage = (typeof ProcessingStage)[keyof typeof ProcessingStage];

export interface ProcessingRow {
  readonly id: string;
  readonly animal: SeededAnimal;
  readonly stage: ProcessingStage;
  readonly liveWeightKg: number;
  readonly carcassWeightKg: number | null;
  readonly whenLabel: string;
}

/** Statuses that put an animal inside a processing facility's workflow. */
const IN_FACILITY: readonly AnimalStatus[] = [
  AnimalStatus.IN_TRANSIT,
  AnimalStatus.RECEIVED,
  AnimalStatus.PROCESSED,
];

export const PROCESSING: readonly ProcessingRow[] = ALL_ANIMALS.filter((a) =>
  IN_FACILITY.includes(a.status),
).map((animal, index) => {
  const live = animal.weightKg ?? 0;
  const stage =
    animal.status === AnimalStatus.IN_TRANSIT
      ? ProcessingStage.AWAITING
      : animal.status === AnimalStatus.RECEIVED
        ? index % 2 === 0
          ? ProcessingStage.INSPECTED
          : ProcessingStage.SLAUGHTERED
        : ProcessingStage.COMPLETED;

  return {
    id: `proc-${animal.id}`,
    animal,
    stage,
    liveWeightKg: live,
    // Dressing percentage: roughly 52% for cattle, 45% for small stock.
    carcassWeightKg:
      stage === ProcessingStage.AWAITING || stage === ProcessingStage.INSPECTED
        ? null
        : Math.round(live * (animal.speciesKey === 'CATTLE' ? 0.52 : 0.45)),
    whenLabel: stage === ProcessingStage.AWAITING ? 'In transit' : `${index + 1} days ago`,
  };
});

export interface BatchRow {
  readonly code: string;
  readonly animal: SeededAnimal;
  readonly processedKg: number;
  readonly liveKg: number;
  readonly yieldPercent: number;
  readonly packagedLabel: string;
  readonly destination: string;
  readonly ready: boolean;
}

export const BATCHES: readonly BatchRow[] = PROCESSING.filter(
  (p) => p.stage === ProcessingStage.COMPLETED && p.carcassWeightKg !== null,
).map((row, index) => {
  const carcass = row.carcassWeightKg as number;
  // Processed weight is below carcass weight after trimming and boning.
  const processed = Math.round(carcass * 0.88);
  return {
    code: formatMeatBatchCode(800 + index),
    animal: row.animal,
    processedKg: processed,
    liveKg: row.liveWeightKg,
    yieldPercent:
      row.liveWeightKg === 0 ? 0 : Math.round((processed / row.liveWeightKg) * 1000) / 10,
    packagedLabel: `${index + 1} days ago`,
    destination: index % 3 === 0 ? 'Malindi butchery' : index % 3 === 1 ? 'Hola market' : 'Wholesaler',
    ready: index % 4 !== 0,
  };
});

/* ------------------------------------------------------------------ *
 * Audit log
 * ------------------------------------------------------------------ */

export interface AuditRow {
  readonly id: string;
  readonly time: string;
  readonly actor: string;
  readonly role: UserRole;
  readonly action: string;
  readonly subject: string;
  readonly tone: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'earth';
}

/**
 * A day in the life of one animal, plus surrounding county activity.
 *
 * Insert-only in the real system: update and delete are revoked at the
 * database level, so not even an administrator can rewrite this.
 */
export const AUDIT: readonly AuditRow[] = [
  {
    id: 'a1',
    time: '16:03',
    actor: 'Fatuma Noor',
    role: UserRole.PROCESSOR,
    action: 'Received animal at facility',
    subject: 'COW-000002 · Bura Modern Abattoir',
    tone: 'earth',
  },
  {
    id: 'a2',
    time: '14:20',
    actor: 'Ahmed Hassan',
    role: UserRole.FARMER,
    action: 'Accepted offer',
    subject: 'COW-000002 · KSh 115,500',
    tone: 'success',
  },
  {
    id: 'a3',
    time: '12:34',
    actor: 'Amina Salim',
    role: UserRole.TRADER,
    action: 'Placed offer',
    subject: 'COW-000002 · KSh 115,500',
    tone: 'info',
  },
  {
    id: 'a4',
    time: '10:15',
    actor: 'Dr Omar Hassan',
    role: UserRole.VET_OFFICER,
    action: 'Verified animal health',
    subject: 'COW-000002 · inspection passed',
    tone: 'success',
  },
  {
    id: 'a5',
    time: '09:42',
    actor: 'Ahmed Hassan',
    role: UserRole.FARMER,
    action: 'Registered animal',
    subject: 'COW-000002 · Chewele ward',
    tone: 'default',
  },
  {
    id: 'a6',
    time: '09:10',
    actor: 'Grace Wanjiku',
    role: UserRole.ADMIN,
    action: 'Approved business verification',
    subject: 'Kipande Traders Ltd',
    tone: 'success',
  },
  {
    id: 'a7',
    time: '08:55',
    actor: 'Dr Omar Hassan',
    role: UserRole.VET_OFFICER,
    action: 'Scheduled inspection',
    subject: 'CML-000001 · movement permit',
    tone: 'warning',
  },
  {
    id: 'a8',
    time: '08:31',
    actor: 'Amina Salim',
    role: UserRole.TRADER,
    action: 'Requested movement permit',
    subject: 'CML-000001 · Hirimani to Hola',
    tone: 'warning',
  },
  {
    id: 'a9',
    time: '07:58',
    actor: 'Amina Salim',
    role: UserRole.TRADER,
    action: 'Submitted business documents',
    subject: 'Kipande Traders Ltd',
    tone: 'info',
  },
  {
    id: 'a10',
    time: '07:12',
    actor: 'Fatuma Noor',
    role: UserRole.PROCESSOR,
    action: 'Created meat batch',
    subject: 'MB-000800 · from SHP-000002',
    tone: 'earth',
  },
];
