/**
 * The livestock service.
 *
 * A focused slice of `AnimalApi` — the operations the screens actually perform
 * today. The full contract in `@bura/core` remains the target; implementing all
 * fifteen methods before any of them is wired to a screen would be inventory,
 * not progress.
 *
 * Both adapters implement this, so the app runs against the seeded data or
 * against Supabase with no screen change.
 */

import type { AnimalSummary, AnimalStatus, Uuid, VerificationStatus } from '@bura/core';

/** An animal with the joined names the lists render. */
export interface LivestockRow extends AnimalSummary {
  readonly ownerId: Uuid;
  readonly ownerName: string | null;
  /**
   * What the owner is, which decides who may bid.
   *
   * A farmer's listing takes offers from traders and processors; a trader's
   * takes them from processors alone. The screen needs this so it never offers
   * a button that leads to a refusal.
   */
  readonly ownerRole: string | null;
  readonly locationId: Uuid | null;
  readonly colourMarkings: string | null;
  readonly distinguishingFeatures: string | null;
  readonly askingPrice: number | null;
  readonly registeredAt: string;
  readonly verifiedAt: string | null;
  /**
   * An offer has been accepted and the sale has not finished.
   *
   * Shown on the marketplace so a rival buyer does not waste an offer on an
   * animal that is already spoken for. It says nothing about who agreed it or
   * for how much — a boolean is all that leaks.
   */
  readonly saleAgreed: boolean;
}

export interface RegisterAnimalInput {
  readonly speciesId: Uuid;
  readonly breedId: Uuid | null;
  readonly sex: AnimalSummary['sex'];
  readonly estimatedAgeMonths: number;
  readonly weightKg: number | null;
  readonly colourMarkings: string;
  readonly distinguishingFeatures: string | null;
  readonly locationId: Uuid;
}

export interface TraceEvent {
  readonly id: Uuid;
  readonly eventType: string;
  readonly actorName: string | null;
  /**
   * Null for anyone outside the trade.
   *
   * When something happened is a commercial term here: an animal listed by a
   * farmer and re-listed by a trader within the hour states the terms as
   * plainly as the figures would. The parties, the vet and the county office
   * see the times; a rival buyer sees the order of events instead.
   */
  readonly occurredAt: string | null;
  /** Position in the animal life, oldest first. Always present. */
  readonly step: number;
}

export interface HealthRecordRow {
  readonly id: Uuid;
  readonly recordType: string;
  readonly result: string | null;
  readonly notes: string | null;
  readonly officerName: string | null;
  readonly performedAt: string;
}

export interface LivestockApi {
  /** The caller's own animals. */
  myAnimals(): Promise<readonly LivestockRow[]>;

  /**
   * Every animal the caller may see.
   *
   * For a veterinary officer or an administrator that is the county; for anyone
   * else it is their own plus whatever is listed. The difference is decided by
   * row level security, not here.
   */
  allAnimals(): Promise<readonly LivestockRow[]>;

  /** Animals currently offered for sale. */
  marketplace(): Promise<readonly LivestockRow[]>;

  /** Animals waiting on a veterinary decision. */
  awaitingVerification(): Promise<readonly LivestockRow[]>;

  byCode(code: string): Promise<LivestockRow | null>;

  register(input: RegisterAnimalInput): Promise<LivestockRow>;

  /** Veterinary officers only; the backend enforces that. */
  verify(animalId: Uuid, passed: boolean, notes: string | null): Promise<LivestockRow>;

  /** Owner only, and only once verified. */
  setListing(animalId: Uuid, list: boolean, askingPrice: number | null): Promise<LivestockRow>;

  traceOf(animalId: Uuid): Promise<readonly TraceEvent[]>;
  healthOf(animalId: Uuid): Promise<readonly HealthRecordRow[]>;

  /**
   * What has happened recently, across the animals the caller may see.
   *
   * Feeds the dashboards. These used to be hardcoded strings naming animals
   * that never existed, which read as real activity on an otherwise empty
   * account — so this returns nothing until something actually happens.
   */
  recentActivity(limit?: number): Promise<readonly ActivityItem[]>;
}

/** A traceability event with enough context to render one dashboard row. */
export interface ActivityItem {
  readonly id: Uuid;
  readonly eventType: string;
  readonly animalCode: string | null;
  readonly actorName: string | null;
  readonly occurredAt: string;
}

/** Counts the dashboards render, derived from one fetch rather than several. */
export interface LivestockCounts {
  readonly total: number;
  readonly verified: number;
  readonly awaitingVerification: number;
  readonly forSale: number;
  readonly sold: number;
  readonly flagged: number;
  readonly inTransit: number;
  readonly received: number;
  readonly processed: number;
}

export function countOf(rows: readonly LivestockRow[]): LivestockCounts {
  const by = (s: AnimalStatus) => rows.filter((r) => r.status === s).length;
  const verification = (v: VerificationStatus) =>
    rows.filter((r) => r.verificationStatus === v).length;

  return {
    total: rows.length,
    verified: verification('VERIFIED' as VerificationStatus),
    // UNVERIFIED and PENDING both mean "a veterinary officer still has to look".
    awaitingVerification: rows.filter(
      (r) => r.verificationStatus === 'UNVERIFIED' || r.verificationStatus === 'PENDING',
    ).length,
    forSale: by('AVAILABLE_FOR_SALE' as AnimalStatus),
    sold: by('SOLD' as AnimalStatus),
    flagged: by('FLAGGED' as AnimalStatus),
    inTransit: by('IN_TRANSIT' as AnimalStatus),
    received: by('RECEIVED' as AnimalStatus),
    processed: by('PROCESSED' as AnimalStatus),
  };
}
