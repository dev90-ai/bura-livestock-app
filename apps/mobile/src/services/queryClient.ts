/**
 * React Query configuration.
 *
 * Tuned for intermittent 2G rather than for a desk on fibre (brief 15):
 *
 *   - The cache is persisted, so the app opens with useful data instantly
 *     instead of a spinner over an empty list.
 *   - `staleTime` is generous. Refetching a herd list because the user changed
 *     tabs wastes a bundle the user paid for.
 *   - Retry policy comes from the error vocabulary, so a FORBIDDEN is never
 *     retried while a TIMEOUT is.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { QueryClient } from '@tanstack/react-query';
import { shouldRetry } from '@bura/core';

/** How long a cached page stays usable offline before it is discarded. */
const CACHE_MAX_AGE_MS = 1000 * 60 * 60 * 24 * 7;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 2,
      gcTime: CACHE_MAX_AGE_MS,
      retry: shouldRetry,
      retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 15000),
      // The OS already refetches on reconnect; refetching on every screen focus
      // as well doubles data use for no benefit on a slow link.
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
      networkMode: 'offlineFirst',
    },
    mutations: {
      // Mutations are never retried automatically. A retried offer or payment
      // is a duplicate commitment; replay is the offline queue's job, and it
      // carries an idempotency key precisely so that it is safe.
      retry: false,
      networkMode: 'offlineFirst',
    },
  },
});

export const queryPersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: 'bura.query-cache',
  throttleTime: 2000,
});

export const persistOptions = {
  persister: queryPersister,
  maxAge: CACHE_MAX_AGE_MS,
  dehydrateOptions: {
    shouldDehydrateQuery: (query: { queryKey: readonly unknown[]; state: { status: string } }) => {
      if (query.state.status !== 'success') return false;
      // Scan results are deliberately never persisted. Brief 8 rule 12: a scan
      // must always hit the server, because a cached answer could hide a theft
      // flag raised minutes ago.
      return query.queryKey[0] !== 'scan';
    },
  },
} as const;
