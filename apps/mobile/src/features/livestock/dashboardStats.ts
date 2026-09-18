/**
 * Dashboard figures, computed from the rows already on screen.
 *
 * These keep the shapes the dashboards were written against, so the layouts did
 * not have to change — only where the numbers come from.
 *
 * Where a figure has no backing data yet it returns zero rather than a
 * plausible-looking constant. The previous versions returned invented numbers
 * (27 meat batches, KSh 412,000 spent) which read as real and were not; on a
 * dashboard now fed by the live register, that is worse than an honest nought.
 */

import type { LivestockRow } from '@/api/livestock';
import { AnimalStatus, VerificationStatus } from '@bura/core';

function countBy(rows: readonly LivestockRow[], status: AnimalStatus): number {
  return rows.filter((r) => r.status === status).length;
}

/** A newly registered animal is UNVERIFIED; an explicit request makes it PENDING. */
function awaitingCheck(rows: readonly LivestockRow[]): number {
  return rows.filter(
    (r) =>
      r.verificationStatus === VerificationStatus.UNVERIFIED ||
      r.verificationStatus === VerificationStatus.PENDING,
  ).length;
}

function verified(rows: readonly LivestockRow[]): number {
  return rows.filter((r) => r.verificationStatus === VerificationStatus.VERIFIED).length;
}

export interface FarmerFigures {
  readonly total: number;
  readonly verified: number;
  readonly forSale: number;
  readonly sold: number;
  readonly pendingVetChecks: number;
  readonly pendingOffers: number;
  readonly flagged: number;
  readonly earningsThisMonth: number;
}

export function farmerFigures(rows: readonly LivestockRow[]): FarmerFigures {
  return {
    total: rows.length,
    verified: verified(rows),
    forSale: countBy(rows, AnimalStatus.AVAILABLE_FOR_SALE),
    sold: countBy(rows, AnimalStatus.SOLD),
    pendingVetChecks: awaitingCheck(rows),
    pendingOffers: countBy(rows, AnimalStatus.OFFER_PENDING),
    flagged: countBy(rows, AnimalStatus.FLAGGED),
    // Earnings need transaction records, which do not exist yet.
    earningsThisMonth: 0,
  };
}

export interface TraderFigures {
  readonly availableAnimals: number;
  readonly activeOffers: number;
  readonly acceptedOffers: number;
  readonly purchased: number;
  readonly spendThisMonth: number;
}

export function traderFigures(
  market: readonly LivestockRow[],
  mine: readonly LivestockRow[],
): TraderFigures {
  return {
    availableAnimals: market.length,
    // Offers and payments are the next phase; nothing backs these yet.
    activeOffers: 0,
    acceptedOffers: 0,
    purchased: mine.length,
    spendThisMonth: 0,
  };
}

export interface VetFigures {
  readonly pendingInspections: number;
  readonly inspectedToday: number;
  readonly verifiedAnimals: number;
  readonly healthAlerts: number;
  readonly vaccinationsThisMonth: number;
}

export function vetFigures(county: readonly LivestockRow[]): VetFigures {
  const today = new Date().toDateString();

  return {
    pendingInspections: awaitingCheck(county),
    inspectedToday: county.filter(
      (r) => r.verifiedAt !== null && new Date(r.verifiedAt).toDateString() === today,
    ).length,
    verifiedAnimals: verified(county),
    healthAlerts: countBy(county, AnimalStatus.FLAGGED),
    // Vaccination records are filed but not yet aggregated per officer.
    vaccinationsThisMonth: 0,
  };
}

export interface ProcessorFigures {
  readonly receivedToday: number;
  readonly awaitingProcessing: number;
  readonly processedToday: number;
  readonly meatBatches: number;
  readonly pendingInspections: number;
}

export function processorFigures(rows: readonly LivestockRow[]): ProcessorFigures {
  return {
    receivedToday: countBy(rows, AnimalStatus.RECEIVED),
    awaitingProcessing: countBy(rows, AnimalStatus.IN_TRANSIT),
    processedToday: countBy(rows, AnimalStatus.PROCESSED),
    // Meat batches need their own table, which is the processing phase.
    meatBatches: 0,
    pendingInspections: countBy(rows, AnimalStatus.RECEIVED),
  };
}

export interface AdminFigures {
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

export interface RoleCounts {
  readonly total: number;
  readonly farmers: number;
  readonly traders: number;
  readonly vetOfficers: number;
  readonly processors: number;
}

export function adminFigures(
  county: readonly LivestockRow[],
  users: RoleCounts,
): AdminFigures {
  return {
    totalUsers: users.total,
    farmers: users.farmers,
    traders: users.traders,
    vetOfficers: users.vetOfficers,
    processors: users.processors,
    totalLivestock: county.length,
    verifiedLivestock: verified(county),
    forSale: countBy(county, AnimalStatus.AVAILABLE_FOR_SALE),
    completedTransactions: countBy(county, AnimalStatus.SOLD),
    meatBatches: 0,
    flagged: countBy(county, AnimalStatus.FLAGGED),
  };
}
