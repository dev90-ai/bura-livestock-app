/**
 * Whether the live connection is up, readable from anywhere.
 *
 * The subscription itself is owned by one component at the root, so the status
 * has to travel sideways to the dashboards that display it. A module-level
 * value with `useSyncExternalStore` rather than context: this changes rarely
 * and is read by leaves, and threading a provider through every screen for one
 * boolean is not worth the re-renders.
 */

import { useSyncExternalStore } from 'react';

export type RealtimeStatus = 'connecting' | 'live' | 'offline';

let current: RealtimeStatus = 'connecting';
const listeners = new Set<() => void>();

/** Called by the realtime bridge. Not for screens. */
export function setRealtimeStatus(next: RealtimeStatus): void {
  if (next === current) return;
  current = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function snapshot(): RealtimeStatus {
  return current;
}

export function useRealtimeStatus(): RealtimeStatus {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
