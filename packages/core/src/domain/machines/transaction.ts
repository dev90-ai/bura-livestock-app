/**
 * The transaction state machine (brief 8).
 *
 * This table is the SINGLE declaration of which transitions are legal and who
 * may perform them. It is consumed in three places:
 *
 *   - the mobile app, to decide which actions to render;
 *   - the unit test suite, which walks every edge and every non-edge;
 *   - the SQL generator, which emits the CHECK/CASE logic inside the
 *     `fn_transaction_transition` SECURITY DEFINER function.
 *
 * The client copy is a convenience for the UI only. The database re-derives the
 * same rules and rejects anything illegal, because the client is assumed
 * hostile (brief 13). Never let a transition reach the database as a bare
 * UPDATE on `transactions.status`.
 *
 * Note on the brief's `AVAILABLE` state: that is a *listing* status, not a
 * transaction status. A transaction row does not exist until the first offer,
 * so this machine's initial state is OFFER_MADE.
 */

import { TransactionStatus } from '../enums';

/** Who is attempting the transition. */
export const TransactionActor = {
  /** The farmer who currently owns the animal. */
  SELLER: 'SELLER',
  /** The trader or processor who made the offer. */
  BUYER: 'BUYER',
  /** An administrator, including a veterinary officer where in scope. */
  ADMIN: 'ADMIN',
  /**
   * The platform itself: an M-Pesa callback, an expiry sweep, an escrow
   * auto-release timeout. Never a human, and never reachable from a client.
   */
  SYSTEM: 'SYSTEM',
} as const;
export type TransactionActor = (typeof TransactionActor)[keyof typeof TransactionActor];

export interface TransactionTransition {
  readonly from: TransactionStatus;
  readonly to: TransactionStatus;
  /** Roles permitted to trigger this edge. */
  readonly actors: readonly TransactionActor[];
  /** Why this edge exists, in the language of the domain. */
  readonly reason: string;
  /**
   * Preconditions the database must re-check inside the transition function.
   * Named here so the SQL and the tests cannot drift apart.
   */
  readonly guards?: readonly TransactionGuard[];
}

/**
 * Named preconditions. Each maps to a specific assertion in
 * `fn_transaction_transition`; the constant exists so a guard can never be
 * silently dropped from the SQL without a failing test.
 */
export const TransactionGuard = {
  /** Animal is not flagged, stolen, deceased or already processed (rule 4, 6). */
  ANIMAL_TRANSACTABLE: 'ANIMAL_TRANSACTABLE',
  /** Seller still holds current ownership of the animal (rule 3). */
  SELLER_STILL_OWNS: 'SELLER_STILL_OWNS',
  /** Buyer is verified, or the amount is under the unverified ceiling (rule 7). */
  BUYER_WITHIN_LIMIT: 'BUYER_WITHIN_LIMIT',
  /** No other accepted offer exists on this animal (rule 5). */
  NO_COMPETING_ACCEPTANCE: 'NO_COMPETING_ACCEPTANCE',
  /** A confirmed Daraja callback exists for this transaction. */
  PAYMENT_CALLBACK_CONFIRMED: 'PAYMENT_CALLBACK_CONFIRMED',
  /** An approved, unexpired movement permit covers this animal (rule 11). */
  APPROVED_PERMIT_EXISTS: 'APPROVED_PERMIT_EXISTS',
  /** Both parties have confirmed the physical handover. */
  BOTH_PARTIES_CONFIRMED: 'BOTH_PARTIES_CONFIRMED',
  /** Any withdrawal period from a veterinary treatment has elapsed (brief 10). */
  WITHDRAWAL_PERIOD_ELAPSED: 'WITHDRAWAL_PERIOD_ELAPSED',
} as const;
export type TransactionGuard = (typeof TransactionGuard)[keyof typeof TransactionGuard];

const S = TransactionStatus;
const A = TransactionActor;
const G = TransactionGuard;

/** The complete edge list. Anything not here is illegal by construction. */
export const TRANSACTION_TRANSITIONS: readonly TransactionTransition[] = [
  {
    from: S.OFFER_MADE,
    to: S.OFFER_COUNTERED,
    actors: [A.SELLER, A.BUYER],
    reason: 'Either party proposes a different price; negotiation continues.',
    guards: [G.ANIMAL_TRANSACTABLE, G.SELLER_STILL_OWNS],
  },
  {
    from: S.OFFER_MADE,
    to: S.OFFER_ACCEPTED,
    actors: [A.SELLER],
    reason: 'Seller accepts the asking or offered price.',
    guards: [
      G.ANIMAL_TRANSACTABLE,
      G.SELLER_STILL_OWNS,
      G.BUYER_WITHIN_LIMIT,
      G.NO_COMPETING_ACCEPTANCE,
      G.WITHDRAWAL_PERIOD_ELAPSED,
    ],
  },
  {
    from: S.OFFER_MADE,
    to: S.OFFER_REJECTED,
    actors: [A.SELLER],
    reason: 'Seller declines outright.',
  },
  {
    from: S.OFFER_MADE,
    to: S.CANCELLED,
    actors: [A.BUYER],
    reason: 'Buyer withdraws before the seller responds.',
  },
  {
    from: S.OFFER_MADE,
    to: S.OFFER_EXPIRED,
    actors: [A.SYSTEM],
    reason: 'Offer validity window elapsed with no seller response.',
  },

  {
    from: S.OFFER_COUNTERED,
    to: S.OFFER_COUNTERED,
    actors: [A.SELLER, A.BUYER],
    reason: 'Further round of negotiation; each counter supersedes the last.',
    guards: [G.ANIMAL_TRANSACTABLE, G.SELLER_STILL_OWNS],
  },
  {
    from: S.OFFER_COUNTERED,
    to: S.OFFER_ACCEPTED,
    actors: [A.SELLER, A.BUYER],
    reason: 'The party who received the counter accepts it.',
    guards: [
      G.ANIMAL_TRANSACTABLE,
      G.SELLER_STILL_OWNS,
      G.BUYER_WITHIN_LIMIT,
      G.NO_COMPETING_ACCEPTANCE,
      G.WITHDRAWAL_PERIOD_ELAPSED,
    ],
  },
  {
    from: S.OFFER_COUNTERED,
    to: S.OFFER_REJECTED,
    actors: [A.SELLER, A.BUYER],
    reason: 'Negotiation breaks down.',
  },
  {
    from: S.OFFER_COUNTERED,
    to: S.OFFER_EXPIRED,
    actors: [A.SYSTEM],
    reason: 'Counter-offer window elapsed with no response.',
  },

  {
    from: S.OFFER_ACCEPTED,
    to: S.PAYMENT_PENDING,
    actors: [A.BUYER],
    reason: 'Buyer initiates the M-Pesa STK push.',
    guards: [G.ANIMAL_TRANSACTABLE, G.SELLER_STILL_OWNS],
  },
  {
    from: S.OFFER_ACCEPTED,
    to: S.CANCELLED,
    actors: [A.SELLER, A.BUYER, A.ADMIN],
    reason: 'Either party pulls out before any money moves.',
  },

  {
    from: S.PAYMENT_PENDING,
    to: S.PAYMENT_CONFIRMED,
    actors: [A.SYSTEM],
    reason:
      'Daraja callback confirms funds. SYSTEM only -- the client is never trusted ' +
      'to assert that payment succeeded.',
    guards: [G.PAYMENT_CALLBACK_CONFIRMED],
  },
  {
    from: S.PAYMENT_PENDING,
    to: S.CANCELLED,
    actors: [A.SYSTEM, A.BUYER],
    reason: 'STK push failed, was declined on the handset, or timed out.',
  },

  {
    from: S.PAYMENT_CONFIRMED,
    to: S.OWNERSHIP_TRANSFERRED,
    actors: [A.SYSTEM],
    reason:
      'Ownership row is appended and the animal reassigned, in the same ' +
      'transaction as the trace event. Never a direct client UPDATE.',
    guards: [G.PAYMENT_CALLBACK_CONFIRMED, G.SELLER_STILL_OWNS],
  },
  {
    from: S.PAYMENT_CONFIRMED,
    to: S.DISPUTED,
    actors: [A.BUYER, A.SELLER],
    reason: 'A party disputes before handover; funds stay in escrow.',
  },

  {
    from: S.OWNERSHIP_TRANSFERRED,
    to: S.IN_TRANSIT,
    actors: [A.BUYER],
    reason: 'Animal begins its journey under an approved movement permit.',
    guards: [G.APPROVED_PERMIT_EXISTS],
  },
  {
    from: S.OWNERSHIP_TRANSFERRED,
    to: S.COMPLETED,
    actors: [A.BUYER],
    reason: 'Buyer collected in person; no separate transit leg to record.',
    guards: [G.BOTH_PARTIES_CONFIRMED],
  },
  {
    from: S.OWNERSHIP_TRANSFERRED,
    to: S.DISPUTED,
    actors: [A.BUYER, A.SELLER],
    reason: 'Animal delivered does not match the listing, or was not delivered.',
  },

  {
    from: S.IN_TRANSIT,
    to: S.RECEIVED_BY_PROCESSOR,
    actors: [A.BUYER],
    reason: 'Processor scans the ear tag on arrival at the facility.',
  },
  {
    from: S.IN_TRANSIT,
    to: S.DISPUTED,
    actors: [A.BUYER, A.SELLER, A.ADMIN],
    reason: 'Animal lost, died or was diverted in transit.',
  },

  {
    from: S.RECEIVED_BY_PROCESSOR,
    to: S.COMPLETED,
    actors: [A.BUYER, A.SYSTEM],
    reason:
      'Receipt confirmed, escrow released to the seller. SYSTEM covers the ' +
      'auto-release timeout when the buyer never confirms.',
    guards: [G.BOTH_PARTIES_CONFIRMED],
  },
  {
    from: S.RECEIVED_BY_PROCESSOR,
    to: S.DISPUTED,
    actors: [A.BUYER],
    reason: 'Condition on arrival is contested.',
  },

  {
    from: S.DISPUTED,
    to: S.RESOLVED,
    actors: [A.ADMIN],
    reason: 'Administrator rules; funds released or refunded accordingly.',
  },
  {
    from: S.RESOLVED,
    to: S.COMPLETED,
    actors: [A.ADMIN],
    reason: 'Dispute resolved in favour of completing the sale.',
  },
  {
    from: S.RESOLVED,
    to: S.CANCELLED,
    actors: [A.ADMIN],
    reason: 'Dispute resolved by unwinding the sale and refunding the buyer.',
  },
];

/** States from which no further transition is possible. */
export const TERMINAL_TRANSACTION_STATES: readonly TransactionStatus[] = [
  S.COMPLETED,
  S.OFFER_REJECTED,
  S.OFFER_EXPIRED,
  S.CANCELLED,
];

/** The state a newly created transaction starts in. */
export const INITIAL_TRANSACTION_STATE: TransactionStatus = S.OFFER_MADE;

/* ------------------------------------------------------------------ *
 * Query helpers
 * ------------------------------------------------------------------ */

/** Every transition legal from `from`, regardless of actor. */
export function transitionsFrom(from: TransactionStatus): readonly TransactionTransition[] {
  return TRANSACTION_TRANSITIONS.filter((t) => t.from === from);
}

/** The transition matching this exact edge and actor, or null. */
export function findTransition(
  from: TransactionStatus,
  to: TransactionStatus,
  actor: TransactionActor,
): TransactionTransition | null {
  return (
    TRANSACTION_TRANSITIONS.find(
      (t) => t.from === from && t.to === to && t.actors.includes(actor),
    ) ?? null
  );
}

/**
 * Whether `actor` may move a transaction from `from` to `to`.
 *
 * Advisory only. The same question is answered authoritatively by the database,
 * and the two answers are asserted equal by the integration tests.
 */
export function canTransition(
  from: TransactionStatus,
  to: TransactionStatus,
  actor: TransactionActor,
): boolean {
  return findTransition(from, to, actor) !== null;
}

export function isTerminal(status: TransactionStatus): boolean {
  return TERMINAL_TRANSACTION_STATES.includes(status);
}

/** The states an actor can reach from here -- used to render action buttons. */
export function availableActions(
  from: TransactionStatus,
  actor: TransactionActor,
): readonly TransactionStatus[] {
  return transitionsFrom(from)
    .filter((t) => t.actors.includes(actor))
    .map((t) => t.to);
}
