/**
 * `PaymentsApi` without a server.
 *
 * Refuses, for the same reason as the other mocks: a payment that exists only
 * on one handset is worse than no payment, because it looks like one.
 */

import { ApiError, ApiErrorCode } from '@bura/core';
import type { MpesaConfig, PaymentRow, PaymentsApi } from '../payments';

function forbid(message: string): never {
  throw new ApiError(ApiErrorCode.FORBIDDEN, message);
}

export class MockPaymentsApi implements PaymentsApi {
  async mine(): Promise<readonly PaymentRow[]> {
    return [];
  }

  async forTransaction(): Promise<readonly PaymentRow[]> {
    return [];
  }

  async config(): Promise<MpesaConfig | null> {
    return null;
  }

  async requestMpesa(): Promise<PaymentRow> {
    forbid('M-Pesa needs the live service.');
  }

  async check(): Promise<PaymentRow> {
    forbid('Checking a payment needs the live service.');
  }

  async simulate(): Promise<PaymentRow> {
    forbid('Settling a payment needs the live service.');
  }
}
