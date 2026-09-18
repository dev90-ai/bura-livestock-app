/**
 * `PaymentsApi` against Supabase.
 *
 * Every write is an RPC. The app never touches the Daraja API directly and
 * holds no Daraja credential: it asks the database to ask Safaricom, and the
 * database refuses if the caller is not the buyer.
 */

import { supabase } from './client';
import { ApiError, ApiErrorCode, type Uuid } from '@bura/core';
import type {
  MpesaConfig,
  PaymentRow,
  PaymentStatus,
  PaymentsApi,
} from '../payments';
import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';

/** See the note in SupabaseLivestockApi: the generated types predate these views. */
const db = supabase as unknown as SupabaseClient;

interface PaymentViewRow {
  id: string;
  transaction_id: string;
  animal_code: string;
  payer_id: string;
  payer_name: string | null;
  amount: number | string;
  method: string;
  status: PaymentStatus;
  phone: string;
  checkout_request_id: string | null;
  mpesa_receipt: string | null;
  result_code: number | null;
  result_desc: string | null;
  simulated: boolean;
  requested_at: string;
  completed_at: string | null;
}

function num(value: number | string | null): number {
  if (value === null) return 0;
  const n = typeof value === 'number' ? value : Number.parseFloat(value);
  return Number.isFinite(n) ? n : 0;
}

function toRow(row: PaymentViewRow): PaymentRow {
  return {
    id: row.id as Uuid,
    transactionId: row.transaction_id as Uuid,
    animalCode: row.animal_code,
    payerId: row.payer_id as Uuid,
    payerName: row.payer_name,
    amount: num(row.amount),
    method: row.method,
    status: row.status,
    phone: row.phone,
    checkoutRequestId: row.checkout_request_id,
    mpesaReceipt: row.mpesa_receipt,
    resultCode: row.result_code,
    resultDesc: row.result_desc,
    simulated: row.simulated,
    requestedAt: row.requested_at,
    completedAt: row.completed_at,
  };
}

function translate(error: PostgrestError): ApiError {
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

function firstOf<T>(data: T | T[] | null): T | null {
  if (data === null) return null;
  return Array.isArray(data) ? (data[0] ?? null) : data;
}

export class SupabasePaymentsApi implements PaymentsApi {
  async mine(): Promise<readonly PaymentRow[]> {
    // RLS limits this to sales the caller is party to, so no filter is needed.
    const { data, error } = (await db
      .from('payment_rows')
      .select('*')
      .order('created_at', { ascending: false })) as unknown as {
      data: PaymentViewRow[] | null;
      error: PostgrestError | null;
    };
    if (error !== null) throw translate(error);
    return (data ?? []).map(toRow);
  }

  async forTransaction(transactionId: Uuid): Promise<readonly PaymentRow[]> {
    const { data, error } = (await db
      .from('payment_rows')
      .select('*')
      .eq('transaction_id', transactionId)
      .order('created_at', { ascending: false })) as unknown as {
      data: PaymentViewRow[] | null;
      error: PostgrestError | null;
    };
    if (error !== null) throw translate(error);
    return (data ?? []).map(toRow);
  }

  async config(): Promise<MpesaConfig | null> {
    const { data, error } = (await db
      .from('mpesa_config')
      .select('environment, shortcode')
      .limit(1)
      .maybeSingle()) as unknown as {
      data: { environment: 'sandbox' | 'production'; shortcode: string } | null;
      error: PostgrestError | null;
    };
    // A missing config row is not worth an error on a screen: it just means
    // payments are not set up, which the pay button reports anyway.
    if (error !== null) return null;
    return data;
  }

  async requestMpesa(transactionId: Uuid, phone: string): Promise<PaymentRow> {
    const { data, error } = await db.rpc('mpesa_request_payment', {
      p_transaction_id: transactionId,
      p_phone: phone,
    });
    if (error !== null) throw translate(error);
    return this.reread(firstOf(data as never));
  }

  async check(paymentId: Uuid): Promise<PaymentRow> {
    const { data, error } = await db.rpc('mpesa_check_payment', {
      p_payment_id: paymentId,
    });
    if (error !== null) throw translate(error);
    return this.reread(firstOf(data as never));
  }

  async simulate(transactionId: Uuid): Promise<PaymentRow> {
    const { data, error } = await db.rpc('mpesa_simulate_payment', {
      p_transaction_id: transactionId,
    });
    if (error !== null) throw translate(error);
    return this.reread(firstOf(data as never));
  }

  /**
   * Read a payment back through the view.
   *
   * The functions return the bare `payments` row, which carries ids where the
   * screen needs an animal code and a payer's name.
   */
  private async reread(row: unknown): Promise<PaymentRow> {
    const raw = row as { id?: string; transaction_id?: string } | null;
    if (raw?.id === undefined || raw.transaction_id === undefined) {
      throw new ApiError(ApiErrorCode.SERVER_ERROR, 'The payment was not recorded.');
    }
    const rows = await this.forTransaction(raw.transaction_id as Uuid);
    const found = rows.find((p) => p.id === raw.id);
    if (found === undefined) {
      throw new ApiError(ApiErrorCode.NOT_FOUND, 'The payment could not be read back.');
    }
    return found;
  }
}
