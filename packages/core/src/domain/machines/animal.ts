/**
 * Animal eligibility rules (brief 8, "Business rules to enforce in the
 * database").
 *
 * These predicates exist so the UI can explain *why* an action is unavailable
 * instead of just disabling a button. Every rule here has a matching constraint
 * or SECURITY DEFINER check in the database; this copy is for explanation, not
 * enforcement.
 *
 * Rules 1, 2, 9 and 10 (immutable IDs, single active QR, no hard deletes,
 * deactivated animals stay traceable) are structural -- they are enforced by
 * column constraints and revoked grants, and have no runtime predicate.
 */

import { AnimalStatus } from '../enums';

/** A machine-readable reason an animal cannot be acted on. */
export const AnimalBlockReason = {
  NOT_OWNER: 'NOT_OWNER',
  NOT_VERIFIED: 'NOT_VERIFIED',
  ALREADY_LISTED: 'ALREADY_LISTED',
  OFFER_IN_PROGRESS: 'OFFER_IN_PROGRESS',
  ALREADY_SOLD: 'ALREADY_SOLD',
  FLAGGED_OR_STOLEN: 'FLAGGED_OR_STOLEN',
  DECEASED: 'DECEASED',
  ALREADY_PROCESSED: 'ALREADY_PROCESSED',
  IN_TRANSIT: 'IN_TRANSIT',
  ARCHIVED: 'ARCHIVED',
  WITHDRAWAL_PERIOD_ACTIVE: 'WITHDRAWAL_PERIOD_ACTIVE',
  NO_APPROVED_PERMIT: 'NO_APPROVED_PERMIT',
} as const;
export type AnimalBlockReason = (typeof AnimalBlockReason)[keyof typeof AnimalBlockReason];

/**
 * The minimum an eligibility check needs to know about an animal. Deliberately
 * narrower than the full `Animal` model so these rules stay usable against a
 * list row, a scan result or a cached record.
 */
export interface AnimalEligibilitySnapshot {
  readonly status: AnimalStatus;
  readonly isVerified: boolean;
  /**
   * End of any veterinary withdrawal period, as an ISO timestamp. An animal
   * under withdrawal may not be listed or slaughtered (brief 10).
   */
  readonly withdrawalUntil: string | null;
  /** Whether an approved, unexpired movement permit covers this animal. */
  readonly hasApprovedPermit: boolean;
}

export type Eligibility =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly reason: AnimalBlockReason };

const ALLOWED: Eligibility = { allowed: true };

function deny(reason: AnimalBlockReason): Eligibility {
  return { allowed: false, reason };
}

/** Statuses that permanently remove an animal from commerce. */
const TERMINAL_STATUSES: readonly AnimalStatus[] = [
  AnimalStatus.SLAUGHTERED,
  AnimalStatus.PROCESSED,
  AnimalStatus.DECEASED,
  AnimalStatus.ARCHIVED,
];

function isWithdrawalActive(snapshot: AnimalEligibilitySnapshot, now: Date): boolean {
  if (snapshot.withdrawalUntil === null) return false;
  const until = Date.parse(snapshot.withdrawalUntil);
  return Number.isFinite(until) && until > now.getTime();
}

/**
 * Rule 3, 4, 6, 7 -- may this animal be put on the marketplace?
 *
 * Ownership (rule 3) is checked separately by the caller, because it needs the
 * viewer's identity which this snapshot deliberately does not carry.
 */
export function canListForSale(
  snapshot: AnimalEligibilitySnapshot,
  now: Date = new Date(),
): Eligibility {
  switch (snapshot.status) {
    case AnimalStatus.FLAGGED:
    case AnimalStatus.STOLEN:
      return deny(AnimalBlockReason.FLAGGED_OR_STOLEN);
    case AnimalStatus.DECEASED:
      return deny(AnimalBlockReason.DECEASED);
    case AnimalStatus.SLAUGHTERED:
    case AnimalStatus.PROCESSED:
      return deny(AnimalBlockReason.ALREADY_PROCESSED);
    case AnimalStatus.ARCHIVED:
      return deny(AnimalBlockReason.ARCHIVED);
    case AnimalStatus.SOLD:
      return deny(AnimalBlockReason.ALREADY_SOLD);
    case AnimalStatus.IN_TRANSIT:
    case AnimalStatus.RECEIVED:
      return deny(AnimalBlockReason.IN_TRANSIT);
    case AnimalStatus.AVAILABLE_FOR_SALE:
      return deny(AnimalBlockReason.ALREADY_LISTED);
    case AnimalStatus.OFFER_PENDING:
      return deny(AnimalBlockReason.OFFER_IN_PROGRESS);
    case AnimalStatus.REGISTERED:
    case AnimalStatus.VERIFIED:
      break;
  }

  if (!snapshot.isVerified) return deny(AnimalBlockReason.NOT_VERIFIED);
  if (isWithdrawalActive(snapshot, now)) {
    return deny(AnimalBlockReason.WITHDRAWAL_PERIOD_ACTIVE);
  }
  return ALLOWED;
}

/** Rule 6 -- may any transaction touch this animal at all? */
export function canTransact(snapshot: AnimalEligibilitySnapshot): Eligibility {
  if (snapshot.status === AnimalStatus.FLAGGED || snapshot.status === AnimalStatus.STOLEN) {
    return deny(AnimalBlockReason.FLAGGED_OR_STOLEN);
  }
  if (TERMINAL_STATUSES.includes(snapshot.status)) {
    return deny(
      snapshot.status === AnimalStatus.DECEASED
        ? AnimalBlockReason.DECEASED
        : snapshot.status === AnimalStatus.ARCHIVED
          ? AnimalBlockReason.ARCHIVED
          : AnimalBlockReason.ALREADY_PROCESSED,
    );
  }
  return ALLOWED;
}

/** Rule 11 -- an approved permit is required before an animal may move. */
export function canEnterTransit(snapshot: AnimalEligibilitySnapshot): Eligibility {
  const transactable = canTransact(snapshot);
  if (!transactable.allowed) return transactable;
  if (!snapshot.hasApprovedPermit) return deny(AnimalBlockReason.NO_APPROVED_PERMIT);
  return ALLOWED;
}

/**
 * Brief 10 -- an animal still inside a drug withdrawal period must not enter
 * the food chain, regardless of who owns it or what the buyer wants.
 */
export function canSlaughter(
  snapshot: AnimalEligibilitySnapshot,
  now: Date = new Date(),
): Eligibility {
  if (snapshot.status === AnimalStatus.FLAGGED || snapshot.status === AnimalStatus.STOLEN) {
    return deny(AnimalBlockReason.FLAGGED_OR_STOLEN);
  }
  if (snapshot.status === AnimalStatus.DECEASED) return deny(AnimalBlockReason.DECEASED);
  if (
    snapshot.status === AnimalStatus.SLAUGHTERED ||
    snapshot.status === AnimalStatus.PROCESSED
  ) {
    return deny(AnimalBlockReason.ALREADY_PROCESSED);
  }
  if (isWithdrawalActive(snapshot, now)) {
    return deny(AnimalBlockReason.WITHDRAWAL_PERIOD_ACTIVE);
  }
  return ALLOWED;
}

/**
 * Whether the animal's identity fields are still editable. They lock on
 * verification, because a verified record is what a buyer relies on.
 */
export function canEditIdentityFields(snapshot: AnimalEligibilitySnapshot): boolean {
  return !snapshot.isVerified && snapshot.status === AnimalStatus.REGISTERED;
}

/** Human-facing copy for each block reason. Keys mirror the i18n bundle. */
export const ANIMAL_BLOCK_REASON_I18N_KEY: Readonly<Record<AnimalBlockReason, string>> = {
  NOT_OWNER: 'animal.blocked.notOwner',
  NOT_VERIFIED: 'animal.blocked.notVerified',
  ALREADY_LISTED: 'animal.blocked.alreadyListed',
  OFFER_IN_PROGRESS: 'animal.blocked.offerInProgress',
  ALREADY_SOLD: 'animal.blocked.alreadySold',
  FLAGGED_OR_STOLEN: 'animal.blocked.flaggedOrStolen',
  DECEASED: 'animal.blocked.deceased',
  ALREADY_PROCESSED: 'animal.blocked.alreadyProcessed',
  IN_TRANSIT: 'animal.blocked.inTransit',
  ARCHIVED: 'animal.blocked.archived',
  WITHDRAWAL_PERIOD_ACTIVE: 'animal.blocked.withdrawalPeriodActive',
  NO_APPROVED_PERMIT: 'animal.blocked.noApprovedPermit',
};
