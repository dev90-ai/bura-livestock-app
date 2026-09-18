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
import type { MeatBatchRow, ProcessingRow } from '@/api/processing';
import type { OfferRow, TransactionRow } from '@/api/trading';
import { AnimalStatus, VerificationStatus } from '@bura/core';

/**
 * The trading and processing rows a dashboard has already fetched.
 *
 * Optional throughout, and empty by default, so a caller that has not fetched
 * them gets an honest zero rather than a figure invented to fill the card. The
 * report builder relies on that: it renders the same numbers without opening
 * the trading screens.
 */
export interface TradeContext {
  readonly viewerId?: string | null;
  readonly offers?: readonly OfferRow[];
  readonly transactions?: readonly TransactionRow[];
  readonly processing?: readonly ProcessingRow[];
  readonly batches?: readonly MeatBatchRow[];
}

const EMPTY: TradeContext = {};

/** Money that actually changed hands this calendar month. */
function settledThisMonth(
  transactions: readonly TransactionRow[],
  side: 'buyer' | 'seller',
  viewerId: string | null | undefined,
): number {
  const now = new Date();
  return transactions
    .filter((t) => {
      if (t.status !== 'COMPLETED') return false;
      if (viewerId != null && (side === 'buyer' ? t.buyerId : t.sellerId) !== viewerId) return false;
      const when = t.completedAt ?? t.paidAt;
      if (when === null) return false;
      const date = new Date(when);
      return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
    })
    .reduce((sum, t) => sum + t.agreedPrice, 0);
}

const LIVE_OFFER = (o: OfferRow) => o.status === 'PENDING' || o.status === 'COUNTERED';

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

export function farmerFigures(
  rows: readonly LivestockRow[],
  trade: TradeContext = EMPTY,
): FarmerFigures {
  const offers = trade.offers ?? [];
  return {
    total: rows.length,
    verified: verified(rows),
    forSale: countBy(rows, AnimalStatus.AVAILABLE_FOR_SALE),
    sold: countBy(rows, AnimalStatus.SOLD),
    pendingVetChecks: awaitingCheck(rows),
    // Offers actually waiting on this farmer, not animals in a state that
    // implies one. The two drift apart the moment an offer is withdrawn.
    pendingOffers: offers.filter(LIVE_OFFER).length,
    flagged: countBy(rows, AnimalStatus.FLAGGED),
    earningsThisMonth: settledThisMonth(trade.transactions ?? [], 'seller', trade.viewerId),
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
  trade: TradeContext = EMPTY,
): TraderFigures {
  const offers = trade.offers ?? [];
  const transactions = trade.transactions ?? [];
  return {
    availableAnimals: market.length,
    activeOffers: offers.filter(LIVE_OFFER).length,
    acceptedOffers: offers.filter((o) => o.status === 'ACCEPTED').length,
    purchased: mine.length,
    spendThisMonth: settledThisMonth(transactions, 'buyer', trade.viewerId),
  };
}

export interface VetFigures {
  readonly pendingInspections: number;
  readonly inspectedToday: number;
  readonly verifiedAnimals: number;
  readonly healthAlerts: number;
  readonly vaccinationsThisMonth: number;
}

export function vetFigures(
  county: readonly LivestockRow[],
  trade: TradeContext = EMPTY,
): VetFigures {
  const today = new Date().toDateString();

  return {
    // Farm verifications plus anything waiting at an abattoir: both are this
    // officer backlog, and splitting them across two cards hid the second.
    pendingInspections: awaitingCheck(county) + (trade.processing ?? []).filter(
      (r) => r.status === 'RECEIVED' || r.status === 'SLAUGHTERED',
    ).length,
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

export function processorFigures(
  rows: readonly LivestockRow[],
  trade: TradeContext = EMPTY,
): ProcessorFigures {
  const records = trade.processing ?? [];
  const today = new Date().toDateString();

  return {
    receivedToday: records.filter(
      (r) => new Date(r.receivedAt).toDateString() === today,
    ).length,
    // On the floor: booked in and not yet finished with.
    awaitingProcessing: records.filter(
      (r) => r.status !== 'DISPATCHED' && r.status !== 'POST_MORTEM_CONDEMNED' &&
             r.status !== 'ANTE_MORTEM_REJECTED',
    ).length,
    processedToday: records.filter(
      (r) => r.slaughteredAt !== null && new Date(r.slaughteredAt).toDateString() === today,
    ).length,
    meatBatches: (trade.batches ?? []).length,
    pendingInspections: records.filter(
      (r) => r.status === 'RECEIVED' || r.status === 'SLAUGHTERED',
    ).length,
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
  trade: TradeContext = EMPTY,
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
    completedTransactions: (trade.transactions ?? []).filter((t) => t.status === 'COMPLETED').length,
    meatBatches: (trade.batches ?? []).length,
    flagged: countBy(county, AnimalStatus.FLAGGED),
  };
}
