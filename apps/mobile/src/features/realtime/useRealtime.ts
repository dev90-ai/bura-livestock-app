/**
 * Live updates.
 *
 * Until now every screen was pull-only: it asked once, and from that moment it
 * was stale. That is why a veterinary officer had to know to refresh before a
 * newly registered animal appeared, and why a farmer could sit on a screen
 * while an offer they cared about arrived unseen. "The data is not real time"
 * was the complaint, and it was accurate.
 *
 * Postgres streams row changes to the client over one channel, and this turns
 * each one into a cache invalidation. It does NOT push the changed row into the
 * cache directly, which would be faster and wrong: what arrives on the wire is
 * the raw table row, and every screen reads through a view that joins names,
 * codes and wards onto it. Invalidating makes the next read fetch the shape the
 * screens actually use.
 *
 * Row level security still applies to the stream. A subscriber is sent only
 * rows their own policies would have let them SELECT, so this changes latency
 * and not exposure.
 */

import { supabase } from '@/api/supabase/client';
import { ApiAdapterKind, env } from '@/config/env';
import { livestockKeys } from '@/features/livestock/useLivestock';
import { notificationKeys } from '@/features/notifications/useNotifications';
import { processingKeys } from '@/features/processing/useProcessing';
import { tradingKeys } from '@/features/trading/useTrading';
import { useProfile } from '@/stores/session';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

/** Which trees a change to each table can affect. */
const AFFECTS: Record<string, readonly (readonly string[])[]> = {
  animals: [livestockKeys.all, tradingKeys.all, processingKeys.all],
  offers: [tradingKeys.all, livestockKeys.all],
  transactions: [tradingKeys.all, livestockKeys.all],
  processing_records: [processingKeys.all, livestockKeys.all],
  meat_batches: [processingKeys.all],
  traceability_events: [livestockKeys.all],
  health_records: [livestockKeys.all],
  notifications: [notificationKeys.all],
};

const TABLES = Object.keys(AFFECTS);

/**
 * Coalesce a burst of changes into one invalidation.
 *
 * Accepting an offer writes an offer, three superseded offers, a transaction,
 * an animal, a traceability event and a notification — seven messages inside a
 * second. Without this the screen would refetch seven times and flicker each
 * time.
 */
const SETTLE_MS = 250;

export type RealtimeStatus = 'connecting' | 'live' | 'offline';

export function useRealtimeSync(): RealtimeStatus {
  const profile = useProfile();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<RealtimeStatus>('connecting');

  // Held in refs so the effect below does not re-subscribe when they change.
  const pending = useRef(new Set<string>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    // Nothing to subscribe to when signed out, and the mock adapter has no
    // server to stream from.
    if (profile === null || env.apiAdapter !== ApiAdapterKind.SUPABASE) {
      setStatus('offline');
      return;
    }

    const flush = () => {
      timer.current = null;
      const tables = [...pending.current];
      pending.current.clear();

      const seen = new Set<string>();
      for (const table of tables) {
        for (const key of AFFECTS[table] ?? []) {
          const id = key.join('/');
          if (seen.has(id)) continue;
          seen.add(id);
          void queryClient.invalidateQueries({ queryKey: key });
        }
      }
    };

    const touch = (table: string) => {
      pending.current.add(table);
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = setTimeout(flush, SETTLE_MS);
    };

    // One channel for every table: a channel costs a websocket subscription,
    // and eight of them for one screen is wasteful on a phone connection.
    const channel = supabase.channel('bura-live');

    for (const table of TABLES) {
      channel.on(
        // The typings for postgres_changes are looser than the runtime
        // contract; the filter object below is exactly what the server expects.
        'postgres_changes' as never,
        { event: '*', schema: 'public', table } as never,
        (() => touch(table)) as never,
      );
    }

    channel.subscribe((state) => {
      if (state === 'SUBSCRIBED') setStatus('live');
      else if (state === 'CHANNEL_ERROR' || state === 'TIMED_OUT') setStatus('offline');
      else if (state === 'CLOSED') setStatus('offline');
    });

    /*
     * Coming back from the background.
     *
     * A socket suspended with the app usually comes back dead, and the client
     * reconnects on its own — but anything that happened while it was asleep
     * was never delivered. So on resume we refetch everything once, rather
     * than trusting a stream that had a hole in it.
     */
    const subscription = AppState.addEventListener('change', (next) => {
      if (next !== 'active') return;
      refetchEverything(queryClient);
    });

    return () => {
      if (timer.current !== null) clearTimeout(timer.current);
      subscription.remove();
      void supabase.removeChannel(channel);
    };
  }, [profile, queryClient]);

  return status;
}

/** Invalidate every server-backed tree. Used on resume and on manual refresh. */
export function refetchEverything(queryClient: QueryClient): void {
  for (const key of [livestockKeys.all, tradingKeys.all, processingKeys.all, notificationKeys.all]) {
    void queryClient.invalidateQueries({ queryKey: key });
  }
}
