/**
 * `NotificationApi` implemented against Supabase.
 *
 * Reads are ordinary table queries; RLS restricts them to the caller's own
 * rows, so no query here filters by profile id — doing that in the client would
 * imply the filter is what protects the data, and it is not.
 *
 * There is no `create` method, and that is not an oversight. Notifications are
 * minted server-side; the table has no INSERT policy at all, because a client
 * that could write one could send any user a message the app renders as a
 * trusted system notice.
 */

import { supabase } from './client';
import {
  ApiError,
  ApiErrorCode,
  type Notification,
  type NotificationApi,
  type NotificationCategory,
  type NotificationChannel,
  type NotificationPreference,
  type NotificationType,
  type Page,
  type PageRequest,
  type Uuid,
} from '@bura/core';
import type { PostgrestError } from '@supabase/supabase-js';

interface NotificationRow {
  id: string;
  profile_id: string;
  notification_type: NotificationType;
  category: NotificationCategory;
  title_key: string;
  body_key: string;
  params: Record<string, string | number> | null;
  deep_link: string | null;
  read_at: string | null;
  created_at: string;
}

const COLUMNS =
  'id, profile_id, notification_type, category, title_key, body_key, params,' +
  ' deep_link, read_at, created_at';

function translate(error: PostgrestError): ApiError {
  if (error.code === 'PGRST301' || error.code === '42501') {
    return new ApiError(ApiErrorCode.FORBIDDEN, error.message);
  }
  return new ApiError(ApiErrorCode.SERVER_ERROR, error.message, { retryable: true });
}

function toNotification(row: NotificationRow): Notification {
  return {
    id: row.id as Uuid,
    profileId: row.profile_id as Uuid,
    notificationType: row.notification_type,
    category: row.category,
    titleKey: row.title_key,
    bodyKey: row.body_key,
    params: row.params ?? {},
    readAt: row.read_at,
    createdAt: row.created_at,
    deepLink: row.deep_link,
  };
}

export class SupabaseNotificationApi implements NotificationApi {
  /**
   * One page of the caller's inbox, newest first.
   *
   * The cursor is the `created_at` of the last row returned, and paging is
   * `created_at < cursor` rather than OFFSET. Offset paging skips or repeats
   * rows when something arrives mid-scroll, which for an inbox is exactly when
   * it happens.
   */
  async list(page: PageRequest, unreadOnly = false): Promise<Page<Notification>> {
    const limit = Math.min(page.limit ?? 20, 50);

    let query = supabase
      .from('notifications')
      // Counting is only meaningful on the first page; past that the `lt`
      // filter below would make the total shrink as you scroll.
      .select(COLUMNS, { count: page.cursor == null ? 'exact' : undefined })
      .order('created_at', { ascending: false })
      .limit(limit);

    if (unreadOnly) query = query.is('read_at', null);
    if (page.cursor != null) query = query.lt('created_at', page.cursor);

    const { data, error, count } = await query;
    if (error !== null) throw translate(error);

    const rows = (data ?? []) as unknown as NotificationRow[];
    const last = rows[rows.length - 1];

    return {
      items: rows.map(toNotification),
      // A short page means the end; only offer a cursor when a next page is
      // plausible, so the caller stops asking.
      nextCursor: rows.length === limit && last !== undefined ? last.created_at : null,
      totalCount: count ?? null,
    };
  }

  async getUnreadCount(): Promise<number> {
    const { data, error } = await supabase.rpc('unread_notification_count');
    if (error !== null) throw translate(error);
    return typeof data === 'number' ? data : 0;
  }

  async markRead(notificationIds: readonly Uuid[]): Promise<void> {
    if (notificationIds.length === 0) return;

    const { error } = await supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .in('id', [...notificationIds]);

    if (error !== null) throw translate(error);
  }

  async markAllRead(): Promise<void> {
    // One round trip rather than fetching ids and sending them back. The
    // function is SECURITY INVOKER, so it can only ever touch the caller's own
    // rows — it takes no argument to forge.
    const { error } = await supabase.rpc('mark_all_notifications_read');
    if (error !== null) throw translate(error);
  }

  async getPreferences(): Promise<readonly NotificationPreference[]> {
    const { data, error } = await supabase
      .from('notification_preferences')
      .select('profile_id, category, channels');

    if (error !== null) throw translate(error);

    return (data ?? []).map((row) => {
      const typed = row as unknown as {
        profile_id: string;
        category: NotificationCategory;
        channels: NotificationChannel[];
      };
      return {
        profileId: typed.profile_id as Uuid,
        category: typed.category,
        channels: typed.channels,
      };
    });
  }

  async setPreference(
    category: NotificationCategory,
    channels: readonly NotificationChannel[],
  ): Promise<void> {
    const { data } = await supabase.auth.getUser();
    const profileId = data.user?.id;
    if (profileId === undefined) {
      throw new ApiError(ApiErrorCode.NOT_AUTHENTICATED, 'No active session');
    }

    const { error } = await supabase
      .from('notification_preferences')
      .upsert(
        { profile_id: profileId, category, channels: channels as NotificationChannel[] },
        { onConflict: 'profile_id,category' },
      );

    if (error !== null) throw translate(error);
  }

  async registerPushToken(token: string, platform: string): Promise<void> {
    const { data } = await supabase.auth.getUser();
    const profileId = data.user?.id;
    if (profileId === undefined) {
      throw new ApiError(ApiErrorCode.NOT_AUTHENTICATED, 'No active session');
    }

    const { error } = await supabase.from('push_tokens').upsert(
      {
        profile_id: profileId,
        token,
        platform,
        last_seen_at: new Date().toISOString(),
      },
      { onConflict: 'token' },
    );

    if (error !== null) throw translate(error);
  }
}
