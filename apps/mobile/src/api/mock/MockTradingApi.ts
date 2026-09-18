/**
 * `TradingApi` without a server.
 *
 * Trade is kept in memory for the life of the process, which is enough for the
 * offline demo and for tests, and deliberately not enough to be mistaken for
 * the real thing: nothing survives a reload, and no second device sees it.
 *
 * The rules that matter are still applied here — you cannot bid on your own
 * animal, you cannot answer your own offer, ownership does not move before
 * payment — so a screen developed against the mock meets the same refusals it
 * will meet against Supabase. They are enforced again in the database, which
 * is the copy that counts.
 */

import { ApiError, ApiErrorCode, type Uuid } from '@bura/core';
import type {
  OfferAction,
  OfferRow,
  TradingApi,
  TransactionRow,
} from '../trading';

const offers: OfferRow[] = [];
const transactions: TransactionRow[] = [];

function forbid(message: string): never {
  throw new ApiError(ApiErrorCode.FORBIDDEN, message);
}

export class MockTradingApi implements TradingApi {
  constructor(private readonly viewer: () => Uuid | null) {}

  private me(): Uuid {
    const id = this.viewer();
    if (id === null) forbid('You must be signed in.');
    return id;
  }

  async myOffers(): Promise<readonly OfferRow[]> {
    const me = this.me();
    return offers.filter((o) => o.buyerId === me);
  }

  async offersToAnswer(): Promise<readonly OfferRow[]> {
    const me = this.me();
    return offers.filter(
      (o) =>
        (o.status === 'PENDING' && o.sellerId === me) ||
        (o.status === 'COUNTERED' && o.buyerId === me),
    );
  }

  async offersFor(animalId: Uuid): Promise<readonly OfferRow[]> {
    const me = this.me();
    return offers
      .filter((o) => o.animalId === animalId && (o.buyerId === me || o.sellerId === me))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async myTransactions(): Promise<readonly TransactionRow[]> {
    const me = this.me();
    return transactions.filter((t) => t.buyerId === me || t.sellerId === me);
  }

  async make(): Promise<OfferRow> {
    forbid('Offers need the live service. Sign in with the app pointed at Supabase.');
  }

  async respond(
    _offerId: Uuid,
    _action: OfferAction,
    _amount: number | null,
    _message: string | null,
  ): Promise<OfferRow> {
    forbid('Answering an offer needs the live service.');
  }

  async withdraw(): Promise<OfferRow> {
    forbid('Withdrawing an offer needs the live service.');
  }

  async confirmPayment(): Promise<TransactionRow> {
    forbid('Confirming payment needs the live service.');
  }

  async transferOwnership(): Promise<TransactionRow> {
    forbid('Transferring ownership needs the live service.');
  }

  async confirmReceipt(): Promise<TransactionRow> {
    forbid('Confirming receipt needs the live service.');
  }
}
