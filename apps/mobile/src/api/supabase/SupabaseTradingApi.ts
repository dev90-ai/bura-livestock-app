/**
 * `TradingApi` against Supabase.
 *
 * Reads go through `offer_rows` and `transaction_rows`, both declared
 * `security_invoker`, so a buyer sees their own negotiations and a rival sees
 * nothing. No filtering happens here beyond narrowing what to ask for —
 * filtering in the client would imply the filter is what protects the data.
 */

import { supabase } from './client';
import { ApiError, ApiErrorCode, type Uuid } from '@bura/core';
import type {
  OfferAction,
  OfferRow,
  OfferStatus,
  TradingApi,
  TransactionRow,
  TransactionStatus,
} from '../trading';
import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';

/** See the note in SupabaseLivestockApi: the generated types predate these views. */
const db = supabase as unknown as SupabaseClient;

interface OfferViewRow {
  id: string;
  animal_id: string;
  animal_code: string;
  species_key: string;
  buyer_id: string;
  buyer_name: string | null;
  seller_id: string;
  seller_name: string | null;
  amount: number | string;
  message: string | null;
  status: OfferStatus;
  author_id: string | null;
  parent_offer_id: string | null;
  responded_at: string | null;
  created_at: string;
}

interface TransactionViewRow {
  id: string;
  animal_id: string;
  animal_code: string;
  species_key: string;
  seller_id: string;
  seller_name: string | null;
  buyer_id: string;
  buyer_name: string | null;
  agreed_price: number | string;
  status: TransactionStatus;
  payment_method: string;
  payment_status: string;
  paid_at: string | null;
  transferred_at: string | null;
  completed_at: string | null;
  created_at: string;
}

/** Postgres numerics arrive as strings; a price rendered as "17500.00" is wrong. */
function num(value: number | string | null): number {
  if (value === null) return 0;
  const n = typeof value === 'number' ? value : Number.parseFloat(value);
  return Number.isFinite(n) ? n : 0;
}

function toOffer(row: OfferViewRow): OfferRow {
  return {
    id: row.id as Uuid,
    animalId: row.animal_id as Uuid,
    animalCode: row.animal_code,
    speciesKey: row.species_key,
    buyerId: row.buyer_id as Uuid,
    buyerName: row.buyer_name,
    sellerId: row.seller_id as Uuid,
    sellerName: row.seller_name,
    amount: num(row.amount),
    message: row.message,
    status: row.status,
    authorId: (row.author_id as Uuid | null) ?? null,
    parentOfferId: (row.parent_offer_id as Uuid | null) ?? null,
    respondedAt: row.responded_at,
    createdAt: row.created_at,
  };
}

function toTransaction(row: TransactionViewRow): TransactionRow {
  return {
    id: row.id as Uuid,
    animalId: row.animal_id as Uuid,
    animalCode: row.animal_code,
    speciesKey: row.species_key,
    sellerId: row.seller_id as Uuid,
    sellerName: row.seller_name,
    buyerId: row.buyer_id as Uuid,
    buyerName: row.buyer_name,
    agreedPrice: num(row.agreed_price),
    status: row.status,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    paidAt: row.paid_at,
    transferredAt: row.transferred_at,
    completedAt: row.completed_at,
    createdAt: row.created_at,
  };
}

function translate(error: PostgrestError): ApiError {
  // The functions raise 42501 for "you are not allowed to do this", with a
  // message written for the person reading it.
  if (error.code === '42501' || error.code === 'P0001') {
    return new ApiError(ApiErrorCode.FORBIDDEN, error.message);
  }
  if (error.code === 'P0002') {
    return new ApiError(ApiErrorCode.NOT_FOUND, error.message);
  }
  if (error.code === '22023' || error.code === '23514') {
    return new ApiError(ApiErrorCode.VALIDATION_FAILED, error.message);
  }
  return new ApiError(ApiErrorCode.SERVER_ERROR, error.message, { retryable: true });
}

/** An RPC returning a row may arrive as a row or a single-element array. */
function firstOf<T>(data: T | T[] | null): T | null {
  if (data === null) return null;
  return Array.isArray(data) ? (data[0] ?? null) : data;
}

async function viewerId(): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

export class SupabaseTradingApi implements TradingApi {
  private async offers(build: () => unknown): Promise<readonly OfferRow[]> {
    const { data, error } = (await build()) as unknown as {
      data: OfferViewRow[] | null;
      error: PostgrestError | null;
    };
    if (error !== null) throw translate(error);
    return (data ?? []).map(toOffer);
  }

  async myOffers(): Promise<readonly OfferRow[]> {
    const me = await viewerId();
    if (me === null) return [];
    return this.offers(() =>
      db.from('offer_rows').select('*')
        .eq('buyer_id', me)
        .order('created_at', { ascending: false }),
    );
  }

  async offersToAnswer(): Promise<readonly OfferRow[]> {
    const me = await viewerId();
    if (me === null) return [];

    // A PENDING offer is the buyer speaking, so the seller answers it; a
    // COUNTERED one is the seller speaking, so the buyer answers. Two queries
    // rather than an `or` with a join condition PostgREST cannot express.
    const [pending, countered] = await Promise.all([
      this.offers(() =>
        db.from('offer_rows').select('*')
          .eq('seller_id', me).eq('status', 'PENDING')
          .order('created_at', { ascending: false }),
      ),
      this.offers(() =>
        db.from('offer_rows').select('*')
          .eq('buyer_id', me).eq('status', 'COUNTERED')
          .order('created_at', { ascending: false }),
      ),
    ]);

    return [...pending, ...countered].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async offersFor(animalId: Uuid): Promise<readonly OfferRow[]> {
    return this.offers(() =>
      db.from('offer_rows').select('*')
        .eq('animal_id', animalId)
        .order('created_at', { ascending: true }),
    );
  }

  async myTransactions(): Promise<readonly TransactionRow[]> {
    const me = await viewerId();
    if (me === null) return [];

    // RLS already limits this to sales the caller is party to, so no filter is
    // needed — asking for everything and getting only yours is the point.
    const { data, error } = (await db
      .from('transaction_rows')
      .select('*')
      .order('created_at', { ascending: false })) as unknown as {
      data: TransactionViewRow[] | null;
      error: PostgrestError | null;
    };

    if (error !== null) throw translate(error);
    return (data ?? []).map(toTransaction);
  }

  async make(animalId: Uuid, amount: number, message: string | null): Promise<OfferRow> {
    const { data, error } = await db.rpc('make_offer', {
      p_animal_id: animalId,
      p_amount: amount,
      p_message: message,
    });
    if (error !== null) throw translate(error);

    const row = firstOf(data as never);
    if (row === null) throw new ApiError(ApiErrorCode.SERVER_ERROR, 'The offer was not recorded.');
    return this.reread(animalId, (row as { id: string }).id);
  }

  async respond(
    offerId: Uuid,
    action: OfferAction,
    amount: number | null,
    message: string | null,
  ): Promise<OfferRow> {
    const { data, error } = await db.rpc('respond_to_offer', {
      p_offer_id: offerId,
      p_action: action,
      p_amount: amount,
      p_message: message,
    });
    if (error !== null) throw translate(error);

    const row = firstOf(data as never) as { id: string; animal_id: string } | null;
    if (row === null) throw new ApiError(ApiErrorCode.SERVER_ERROR, 'The reply was not recorded.');
    return this.reread(row.animal_id as Uuid, row.id);
  }

  async withdraw(offerId: Uuid): Promise<OfferRow> {
    const { data, error } = await db.rpc('withdraw_offer', { p_offer_id: offerId });
    if (error !== null) throw translate(error);

    const row = firstOf(data as never) as { id: string; animal_id: string } | null;
    if (row === null) throw new ApiError(ApiErrorCode.SERVER_ERROR, 'The offer was not withdrawn.');
    return this.reread(row.animal_id as Uuid, row.id);
  }

  /**
   * Read an offer back through the view.
   *
   * The functions return the bare `offers` row, which has no animal code and no
   * party names — everything a screen needs to render it. One extra round trip
   * on a write is cheaper than teaching every caller to join.
   */
  private async reread(animalId: Uuid, offerId: string): Promise<OfferRow> {
    const rows = await this.offersFor(animalId);
    const found = rows.find((r) => r.id === offerId);
    if (found === undefined) {
      throw new ApiError(ApiErrorCode.NOT_FOUND, 'The offer could not be read back.');
    }
    return found;
  }

  async confirmPayment(transactionId: Uuid): Promise<TransactionRow> {
    return this.advance('confirm_payment', transactionId);
  }

  async transferOwnership(transactionId: Uuid): Promise<TransactionRow> {
    return this.advance('transfer_ownership', transactionId);
  }

  async confirmReceipt(transactionId: Uuid): Promise<TransactionRow> {
    return this.advance('confirm_receipt', transactionId);
  }

  private async advance(fn: string, transactionId: Uuid): Promise<TransactionRow> {
    const { data, error } = await db.rpc(fn, { p_transaction_id: transactionId });
    if (error !== null) throw translate(error);

    const row = firstOf(data as never) as { id: string } | null;
    if (row === null) throw new ApiError(ApiErrorCode.SERVER_ERROR, 'The sale did not advance.');

    const all = await this.myTransactions();
    const found = all.find((t) => t.id === row.id);
    if (found === undefined) {
      throw new ApiError(ApiErrorCode.NOT_FOUND, 'The sale could not be read back.');
    }
    return found;
  }
}
