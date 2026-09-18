/**
 * Trading queries and mutations.
 *
 * The same discipline as `useLivestock`: one cache key per question, and every
 * mutation invalidates the whole trading tree plus the livestock tree. An
 * accepted offer changes an animal status, creates a transaction, supersedes
 * three other offers and moves a row between four lists — patching those by
 * hand at each call site is how a stale price ends up on someone screen.
 */

import { api } from '@/api/client';
import { livestockKeys } from '@/features/livestock/useLivestock';
import { useProfile } from '@/stores/session';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { OfferAction, OfferRow, TransactionRow } from '@/api/trading';
import type { Uuid } from '@bura/core';

export const tradingKeys = {
  all: ['trading'] as const,
  myOffers: ['trading', 'my-offers'] as const,
  toAnswer: ['trading', 'to-answer'] as const,
  forAnimal: (id: string) => ['trading', 'animal', id] as const,
  transactions: ['trading', 'transactions'] as const,
};

/** Short, for the same reason as livestock: this is a shared register. */
const STALE = 15_000;

function useSignedIn() {
  return useProfile() !== null;
}

/** Offers the caller has made — the buyer side. */
export function useMyOffers() {
  const enabled = useSignedIn();
  return useQuery({
    queryKey: tradingKeys.myOffers,
    queryFn: () => api.trading.myOffers(),
    enabled,
    staleTime: STALE,
  });
}

/** Offers waiting on the caller, in either direction. */
export function useOffersToAnswer() {
  const enabled = useSignedIn();
  return useQuery({
    queryKey: tradingKeys.toAnswer,
    queryFn: () => api.trading.offersToAnswer(),
    enabled,
    staleTime: STALE,
  });
}

/** The negotiation on one animal, oldest first. */
export function useOffersFor(animalId: string | undefined) {
  return useQuery({
    queryKey: tradingKeys.forAnimal(animalId ?? ''),
    queryFn: () => api.trading.offersFor(animalId as Uuid),
    enabled: animalId !== undefined,
    staleTime: STALE,
  });
}

/** Sales the caller is party to, as buyer or seller. */
export function useMyTransactions() {
  const enabled = useSignedIn();
  return useQuery({
    queryKey: tradingKeys.transactions,
    queryFn: () => api.trading.myTransactions(),
    enabled,
    staleTime: STALE,
  });
}

/** Invalidate everything a trade touches. See the note at the top of this file. */
function useRefreshAll() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: tradingKeys.all });
    void queryClient.invalidateQueries({ queryKey: livestockKeys.all });
  };
}

export function useMakeOffer() {
  const refresh = useRefreshAll();
  return useMutation<OfferRow, Error, { animalId: Uuid; amount: number; message: string | null }>({
    mutationFn: ({ animalId, amount, message }) => api.trading.make(animalId, amount, message),
    onSuccess: refresh,
  });
}

export function useRespondToOffer() {
  const refresh = useRefreshAll();
  return useMutation<
    OfferRow,
    Error,
    { offerId: Uuid; action: OfferAction; amount: number | null; message: string | null }
  >({
    mutationFn: ({ offerId, action, amount, message }) =>
      api.trading.respond(offerId, action, amount, message),
    onSuccess: refresh,
  });
}

export function useWithdrawOffer() {
  const refresh = useRefreshAll();
  return useMutation<OfferRow, Error, Uuid>({
    mutationFn: (offerId) => api.trading.withdraw(offerId),
    onSuccess: refresh,
  });
}

export function useConfirmPayment() {
  const refresh = useRefreshAll();
  return useMutation<TransactionRow, Error, Uuid>({
    mutationFn: (transactionId) => api.trading.confirmPayment(transactionId),
    onSuccess: refresh,
  });
}

export function useConfirmReceipt() {
  const refresh = useRefreshAll();
  return useMutation<TransactionRow, Error, Uuid>({
    mutationFn: (transactionId) => api.trading.confirmReceipt(transactionId),
    onSuccess: refresh,
  });
}

export function useTransferOwnership() {
  const refresh = useRefreshAll();
  return useMutation<TransactionRow, Error, Uuid>({
    mutationFn: (transactionId) => api.trading.transferOwnership(transactionId),
    onSuccess: refresh,
  });
}

/**
 * What the seller has to do next on a sale, in one word.
 *
 * Cash on collection means the platform never observes the money, so the
 * sequence is: the buyer collects and pays, the seller says so, then the
 * seller hands over. Naming the next step here keeps that order in one place
 * rather than spread across the screens that render it.
 */
export function nextStepFor(
  transaction: TransactionRow,
  viewerId: string | null,
): {
  label: string;
  actor: 'you' | 'them';
  action: 'PAY' | 'CONFIRM_PAYMENT' | 'TRANSFER' | 'CONFIRM_RECEIPT' | 'NONE';
} {
  const isSeller = transaction.sellerId === viewerId;

  switch (transaction.status) {
    case 'OFFER_ACCEPTED':
      // Both sides have something to do here, and which one depends on how the
      // money is moving. The buyer can pay by M-Pesa from the app; the seller
      // can say cash arrived. Either settles the sale.
      return isSeller
        ? { label: 'Confirm you have been paid', actor: 'you', action: 'CONFIRM_PAYMENT' }
        : { label: 'Pay for this animal', actor: 'you', action: 'PAY' };
    case 'PAYMENT_CONFIRMED':
      return isSeller
        ? { label: 'Hand the animal over', actor: 'you', action: 'TRANSFER' }
        : { label: 'the seller to hand it over', actor: 'them', action: 'NONE' };
    // Released by the seller, not yet acknowledged by the buyer.
    case 'OWNERSHIP_TRANSFERRED':
      return isSeller
        ? { label: 'the buyer to confirm they received it', actor: 'them', action: 'NONE' }
        : { label: 'Confirm you have received it', actor: 'you', action: 'CONFIRM_RECEIPT' };
    case 'COMPLETED':
      return { label: 'Complete', actor: 'them', action: 'NONE' };
    default:
      return { label: transaction.status.replace(/_/g, ' ').toLowerCase(), actor: 'them', action: 'NONE' };
  }
}
