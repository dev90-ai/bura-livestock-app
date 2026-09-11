/**
 * Notification queries.
 *
 * The unread count is its own query rather than being derived from the list,
 * because the dashboard header renders on every role home and must not pull
 * down rows it never shows. It is one `count(*)` against a partial index.
 *
 * Marking read updates the cache optimistically: the badge should clear the
 * instant you tap, not a round trip later, and the worst case is a badge that
 * reappears on refetch.
 */

import { api } from '@/api/client';
import { useProfile } from '@/stores/session';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Notification, Page, Uuid } from '@bura/core';

export const notificationKeys = {
  all: ['notifications'] as const,
  list: (unreadOnly: boolean) => ['notifications', 'list', unreadOnly] as const,
  unreadCount: ['notifications', 'unreadCount'] as const,
};

/** The badge count. Cheap enough to keep fresh on every dashboard visit. */
export function useUnreadCount() {
  const profile = useProfile();

  return useQuery({
    queryKey: notificationKeys.unreadCount,
    queryFn: () => api.notifications.getUnreadCount(),
    // Signed out there is no inbox, and asking would just 401.
    enabled: profile !== null,
    staleTime: 30_000,
    // A count that fails to load should show nothing, not break the header.
    retry: 1,
  });
}

export function useNotifications(unreadOnly: boolean) {
  const profile = useProfile();

  return useQuery<Page<Notification>>({
    queryKey: notificationKeys.list(unreadOnly),
    queryFn: () => api.notifications.list({ limit: 50 }, unreadOnly),
    enabled: profile !== null,
    staleTime: 15_000,
  });
}

export function useMarkRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (ids: readonly Uuid[]) => api.notifications.markRead(ids),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

export function useMarkAllRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => api.notifications.markAllRead(),
    // Clear the badge immediately. If the call fails the refetch below puts it
    // back, which is a better trade than a badge that lingers after the user
    // has plainly dealt with it.
    onMutate: () => {
      queryClient.setQueryData(notificationKeys.unreadCount, 0);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}
