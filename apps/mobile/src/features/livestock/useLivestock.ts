/**
 * Livestock queries.
 *
 * One cache key per question — "mine", "all", "market", "awaiting" — because
 * the answers genuinely differ by role and by row level security, and pretending
 * otherwise would show a farmer the county register.
 *
 * Every mutation invalidates the whole livestock tree rather than patching
 * individual entries. Verifying an animal moves it between four different
 * lists; reasoning about each one at every call site is how stale rows appear
 * on somebody else's screen.
 */

import { api } from '@/api/client';
import { countOf, type LivestockRow } from '@/api/livestock';
import { useProfile } from '@/stores/session';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Uuid } from '@bura/core';

export const livestockKeys = {
  all: ['livestock'] as const,
  mine: ['livestock', 'mine'] as const,
  county: ['livestock', 'county'] as const,
  market: ['livestock', 'market'] as const,
  awaiting: ['livestock', 'awaiting'] as const,
  byCode: (code: string) => ['livestock', 'code', code] as const,
  trace: (id: string) => ['livestock', 'trace', id] as const,
  health: (id: string) => ['livestock', 'health', id] as const,
};

/**
 * Freshness.
 *
 * Short, because the whole point of moving off the device is that a farmer's
 * registration shows up for the veterinary officer. A minute of staleness on a
 * shared register is a support call.
 */
const STALE = 15_000;

function useSignedIn() {
  return useProfile() !== null;
}

export function useMyAnimals() {
  const enabled = useSignedIn();
  return useQuery({
    queryKey: livestockKeys.mine,
    queryFn: () => api.livestock.myAnimals(),
    enabled,
    staleTime: STALE,
  });
}

/** The county register: what a veterinary officer or administrator sees. */
export function useCountyAnimals() {
  const enabled = useSignedIn();
  return useQuery({
    queryKey: livestockKeys.county,
    queryFn: () => api.livestock.allAnimals(),
    enabled,
    staleTime: STALE,
  });
}

export function useMarketplace() {
  const enabled = useSignedIn();
  return useQuery({
    queryKey: livestockKeys.market,
    queryFn: () => api.livestock.marketplace(),
    enabled,
    staleTime: STALE,
  });
}

export function useAwaitingVerification() {
  const enabled = useSignedIn();
  return useQuery({
    queryKey: livestockKeys.awaiting,
    queryFn: () => api.livestock.awaitingVerification(),
    enabled,
    staleTime: STALE,
  });
}

export function useAnimalByCode(code: string) {
  return useQuery({
    queryKey: livestockKeys.byCode(code),
    queryFn: () => api.livestock.byCode(code),
    enabled: code !== '',
    staleTime: STALE,
  });
}

export function useAnimalTrace(animalId: string | undefined) {
  return useQuery({
    queryKey: livestockKeys.trace(animalId ?? ''),
    queryFn: () => api.livestock.traceOf(animalId as Uuid),
    enabled: animalId !== undefined,
    staleTime: STALE,
  });
}

export function useAnimalHealth(animalId: string | undefined) {
  return useQuery({
    queryKey: livestockKeys.health(animalId ?? ''),
    queryFn: () => api.livestock.healthOf(animalId as Uuid),
    enabled: animalId !== undefined,
    staleTime: STALE,
  });
}

/** Invalidate every livestock view. See the note at the top of this file. */
function useRefreshAll() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: livestockKeys.all });
  };
}

export function useRegisterAnimal() {
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: (input: Parameters<typeof api.livestock.register>[0]) =>
      api.livestock.register(input),
    onSuccess: refresh,
  });
}

/** Veterinary officers only; the backend refuses anyone else. */
export function useVerifyAnimal() {
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: ({
      animalId,
      passed,
      notes,
    }: {
      animalId: Uuid;
      passed: boolean;
      notes: string | null;
    }) => api.livestock.verify(animalId, passed, notes),
    onSuccess: refresh,
  });
}

export function useSetListing() {
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: ({
      animalId,
      list,
      askingPrice,
    }: {
      animalId: Uuid;
      list: boolean;
      askingPrice: number | null;
    }) => api.livestock.setListing(animalId, list, askingPrice),
    onSuccess: refresh,
  });
}

/** Dashboard figures, derived from rows already fetched rather than counted again. */
export function useCounts(rows: readonly LivestockRow[] | undefined) {
  return countOf(rows ?? []);
}
