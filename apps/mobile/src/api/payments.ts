/**
 * The payments service.
 *
 * Two routes to the same place. Cash on collection is the seller saying they
 * were paid; M-Pesa is Safaricom saying it. Both end with the transaction at
 * PAYMENT_CONFIRMED, and neither lets a buyer assert it themselves.
 *
 * Nothing here holds a Daraja credential. The app asks the database to talk to
 * Safaricom; the consumer secret lives in Vault and never leaves the server.
 */

import type { Uuid } from '@bura/core';

export type PaymentStatus =
  | 'INITIATED'
  | 'STK_PUSHED'
  | 'HELD_IN_ESCROW'
  | 'RELEASED'
  | 'REFUNDED'
  | 'FAILED'
  | 'CANCELLED'
  | 'TIMED_OUT';

export interface PaymentRow {
  readonly id: Uuid;
  readonly transactionId: Uuid;
  readonly animalCode: string;
  readonly payerId: Uuid;
  readonly payerName: string | null;
  readonly amount: number;
  readonly method: string;
  readonly status: PaymentStatus;
  readonly phone: string;
  readonly checkoutRequestId: string | null;
  readonly mpesaReceipt: string | null;
  readonly resultCode: number | null;
  readonly resultDesc: string | null;
  /** Stamped by hand for a demonstration rather than by Safaricom. */
  readonly simulated: boolean;
  readonly requestedAt: string;
  readonly completedAt: string | null;
}

export interface MpesaConfig {
  readonly environment: 'sandbox' | 'production';
  readonly shortcode: string;
}

/** A payment that is still waiting on the customer. */
export function isPending(payment: PaymentRow): boolean {
  return payment.status === 'INITIATED' || payment.status === 'STK_PUSHED';
}

/** What to tell the buyer, in their own terms. */
export function describePayment(payment: PaymentRow): string {
  switch (payment.status) {
    case 'INITIATED':
    case 'STK_PUSHED':
      return 'Check your phone and enter your M-Pesa PIN.';
    case 'RELEASED':
      return payment.simulated
        ? 'Marked as paid for this demonstration — no money moved.'
        : `Paid${payment.mpesaReceipt === null ? '' : ` · ${payment.mpesaReceipt}`}`;
    case 'CANCELLED':
      return 'You cancelled the prompt on your phone.';
    case 'TIMED_OUT':
      return 'The prompt expired before it was answered.';
    case 'FAILED':
      return payment.resultDesc ?? 'The payment did not go through.';
    case 'REFUNDED':
      return 'Refunded.';
    case 'HELD_IN_ESCROW':
      return 'Held until the animal changes hands.';
  }
}

export interface PaymentsApi {
  /** Payments on sales the caller is party to. */
  mine(): Promise<readonly PaymentRow[]>;

  forTransaction(transactionId: Uuid): Promise<readonly PaymentRow[]>;

  /** Whether the gateway is pointed at the sandbox, for an honest label. */
  config(): Promise<MpesaConfig | null>;

  /** Buyer only. Sends the STK prompt to their phone. */
  requestMpesa(transactionId: Uuid, phone: string): Promise<PaymentRow>;

  /** Asks Safaricom what happened. Safe to call repeatedly. */
  check(paymentId: Uuid): Promise<PaymentRow>;

  /**
   * Settle without Safaricom, for demonstrations.
   *
   * Refused in production, and the row it writes is marked as simulated.
   */
  simulate(transactionId: Uuid): Promise<PaymentRow>;
}
