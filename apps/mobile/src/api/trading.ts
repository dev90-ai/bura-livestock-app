/**
 * The trading service: offers, negotiation, payment and handover.
 *
 * Shaped like `LivestockApi` — a narrow interface both adapters implement, so
 * the screens never learn which one they are talking to.
 *
 * Every write here is a database function rather than an UPDATE, for the same
 * reason as the livestock writes: the act and its record in the traceability
 * trail have to happen together or not at all.
 */

import type { Uuid } from '@bura/core';

export type OfferStatus =
  | 'PENDING'
  | 'COUNTERED'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'WITHDRAWN'
  | 'EXPIRED'
  | 'SUPERSEDED';

export type TransactionStatus =
  | 'OFFER_MADE'
  | 'OFFER_COUNTERED'
  | 'OFFER_ACCEPTED'
  | 'PAYMENT_PENDING'
  | 'PAYMENT_CONFIRMED'
  | 'OWNERSHIP_TRANSFERRED'
  | 'IN_TRANSIT'
  | 'RECEIVED_BY_PROCESSOR'
  | 'COMPLETED'
  | 'OFFER_REJECTED'
  | 'OFFER_EXPIRED'
  | 'CANCELLED'
  | 'DISPUTED'
  | 'RESOLVED';

export interface OfferRow {
  readonly id: Uuid;
  readonly animalId: Uuid;
  readonly animalCode: string;
  readonly speciesKey: string;
  readonly buyerId: Uuid;
  readonly buyerName: string | null;
  readonly sellerId: Uuid;
  readonly sellerName: string | null;
  readonly amount: number;
  readonly message: string | null;
  readonly status: OfferStatus;
  /**
   * Who wrote this offer.
   *
   * Stored rather than inferred. Inferring it from the status is right while
   * an offer is live and wrong once it has been answered, which rendered a
   * finished negotiation with every round attributed to the buyer.
   */
  readonly authorId: Uuid | null;
  readonly parentOfferId: Uuid | null;
  readonly respondedAt: string | null;
  readonly createdAt: string;
}

export interface TransactionRow {
  readonly id: Uuid;
  readonly animalId: Uuid;
  readonly animalCode: string;
  readonly speciesKey: string;
  readonly sellerId: Uuid;
  readonly sellerName: string | null;
  readonly buyerId: Uuid;
  readonly buyerName: string | null;
  readonly agreedPrice: number;
  readonly status: TransactionStatus;
  readonly paymentMethod: string;
  readonly paymentStatus: string;
  readonly paidAt: string | null;
  readonly transferredAt: string | null;
  readonly completedAt: string | null;
  readonly createdAt: string;
}

/** Accept, reject, or name a different price. */
export type OfferAction = 'ACCEPT' | 'REJECT' | 'COUNTER';

export interface TradingApi {
  /** Offers the caller has made. Buyers only in practice. */
  myOffers(): Promise<readonly OfferRow[]>;

  /** Offers waiting on the caller to answer, in either direction. */
  offersToAnswer(): Promise<readonly OfferRow[]>;

  /** The negotiation on one animal, oldest first. */
  offersFor(animalId: Uuid): Promise<readonly OfferRow[]>;

  /** Sales the caller is a party to, as buyer or seller. */
  myTransactions(): Promise<readonly TransactionRow[]>;

  make(animalId: Uuid, amount: number, message: string | null): Promise<OfferRow>;

  /**
   * Answer an offer.
   *
   * `amount` is required for COUNTER and ignored otherwise. The backend decides
   * whether the caller is entitled to answer — the seller answers a buyer's
   * offer, the buyer answers a counter — so no role is passed here.
   */
  respond(
    offerId: Uuid,
    action: OfferAction,
    amount: number | null,
    message: string | null,
  ): Promise<OfferRow>;

  withdraw(offerId: Uuid): Promise<OfferRow>;

  /** The seller's act: cash on collection, so only they can attest to it. */
  confirmPayment(transactionId: Uuid): Promise<TransactionRow>;

  /** The seller's act, and only once payment is confirmed. */
  transferOwnership(transactionId: Uuid): Promise<TransactionRow>;

  /**
   * The buyer's act: the animal reached them.
   *
   * Closes the sale. Kept separate from the handover so that releasing an
   * animal is not the same thing as somebody agreeing they got it.
   */
  confirmReceipt(transactionId: Uuid): Promise<TransactionRow>;
}
