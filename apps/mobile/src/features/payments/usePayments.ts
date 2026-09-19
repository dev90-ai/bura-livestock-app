/**
 * Payment queries and mutations.
 *
 * The one thing here that differs from the other features: a pending M-Pesa
 * payment is polled. The buyer has their phone in their hand and is entering a
 * PIN, and the answer arrives at Safaricom rather than at us — so while a
 * payment is outstanding this asks every few seconds, and stops the moment it
 * settles.
 *
 * Realtime does not help with that. The row only changes when somebody asks
 * Daraja what happened, so something has to do the asking.
 */

import { api } from '@/api/client';
import { isPending, type PaymentRow } from '@/api/payments';
import { livestockKeys } from '@/features/livestock/useLivestock';
import { tradingKeys } from '@/features/trading/useTrading';
import { useProfile } from '@/stores/session';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import type { Uuid } from '@bura/core';

export const paymentKeys = {
  all: ['payments'] as const,
  mine: ['payments', 'mine'] as const,
  forTransaction: (id: string) => ['payments', 'transaction', id] as const,
  config: ['payments', 'config'] as const,
};

const STALE = 15_000;

/** How often to ask Safaricom while the buyer is at the PIN prompt. */
const POLL_MS = 4_000;

/**
 * How long to keep asking before giving up.
 *
 * A real prompt expires by itself and Daraja says so, which ends the polling.
 * In the sandbox nobody is holding the test handset, so Safaricom answers
 * "still under processing" forever and the screen would spin until the app was
 * closed. Ninety seconds is longer than anyone takes to enter a PIN and short
 * enough not to look broken.
 */
const GIVE_UP_AFTER_MS = 90_000;

function useSignedIn() {
  return useProfile() !== null;
}

export function useMyPayments() {
  const enabled = useSignedIn();
  return useQuery({
    queryKey: paymentKeys.mine,
    queryFn: () => api.payments.mine(),
    enabled,
    staleTime: STALE,
  });
}

export function usePaymentsFor(transactionId: string | undefined) {
  return useQuery({
    queryKey: paymentKeys.forTransaction(transactionId ?? ''),
    queryFn: () => api.payments.forTransaction(transactionId as Uuid),
    enabled: transactionId !== undefined,
    staleTime: STALE,
  });
}

/**
 * Whether payments are pointed at the sandbox.
 *
 * Read so a screen can say so out loud. A demonstration that looks exactly
 * like a real payment is how somebody ends up believing money moved.
 */
export function useMpesaConfig() {
  const enabled = useSignedIn();
  return useQuery({
    queryKey: paymentKeys.config,
    queryFn: () => api.payments.config(),
    enabled,
    // Changes about once, when an administrator sets it up.
    staleTime: 60 * 60 * 1000,
  });
}

function useRefreshAll() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: paymentKeys.all });
    void queryClient.invalidateQueries({ queryKey: tradingKeys.all });
    void queryClient.invalidateQueries({ queryKey: livestockKeys.all });
  };
}

export function useRequestMpesa() {
  const refresh = useRefreshAll();
  return useMutation<PaymentRow, Error, { transactionId: Uuid; phone: string }>({
    mutationFn: ({ transactionId, phone }) => api.payments.requestMpesa(transactionId, phone),
    onSuccess: refresh,
  });
}

export function useSimulatePayment() {
  const refresh = useRefreshAll();
  return useMutation<PaymentRow, Error, Uuid>({
    mutationFn: (transactionId) => api.payments.simulate(transactionId),
    onSuccess: refresh,
  });
}

/**
 * Follow one payment until it settles.
 *
 * Returns the latest state. While the payment is outstanding this polls; once
 * it has an answer the polling stops, so an abandoned screen does not sit
 * calling Safaricom forever.
 */
export function useWatchPayment(paymentId: string | undefined) {
  const queryClient = useQueryClient();

  // Reset whenever a different payment is watched, so a second attempt gets a
  // full window rather than inheriting the first one's clock.
  const startedAt = useRef<number | null>(null);
  useEffect(() => {
    startedAt.current = paymentId === undefined ? null : Date.now();
  }, [paymentId]);

  return useQuery({
    queryKey: [...paymentKeys.all, 'watch', paymentId ?? ''] as const,
    queryFn: async () => {
      const payment = await api.payments.check(paymentId as Uuid);

      // A settled payment moves the sale, so the trading views are stale now.
      if (!isPending(payment)) {
        void queryClient.invalidateQueries({ queryKey: tradingKeys.all });
        void queryClient.invalidateQueries({ queryKey: livestockKeys.all });
        void queryClient.invalidateQueries({ queryKey: paymentKeys.all });
      }

      return payment;
    },
    enabled: paymentId !== undefined,
    refetchInterval: (query) => {
      const payment = query.state.data;
      if (payment !== undefined && !isPending(payment)) return false;

      const since = startedAt.current;
      if (since !== null && Date.now() - since > GIVE_UP_AFTER_MS) return false;

      return POLL_MS;
    },
    // The prompt is live on the buyer's phone; a cached answer is useless.
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
}
