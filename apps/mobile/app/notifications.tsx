/**
 * The notification inbox.
 *
 * Lives at the root rather than inside a role group on purpose. The headless
 * `Tabs` navigator only registers screens declared as `TabTrigger`s, so a route
 * nested in a group but absent from its tab list is unreachable — and all five
 * roles need to reach this one. Pushing from the root also covers the tab bar,
 * which is the right behaviour for a screen you open, read and dismiss.
 *
 * Rows carry translation keys, not sentences: the same database row renders in
 * English or Kiswahili depending on who opens it.
 */

import { EmptyState } from '@/components/ui/EmptyState';
import { FilterChips, ScreenHeader } from '@/components/ui/ListKit';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import {
  useMarkAllRead,
  useMarkRead,
  useNotifications,
  useUnreadCount,
} from '@/features/notifications/useNotifications';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import {
  NotificationCategory,
  type Notification,
  type Theme,
  type Uuid,
} from '@bura/core';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';

type Filter = 'ALL' | 'UNREAD';

type Tone = 'success' | 'warning' | 'danger' | 'info' | 'processing';

/**
 * Icon and tone per category.
 *
 * Category rather than type: there are twenty-odd types and six categories, and
 * a reader scanning an inbox is distinguishing "money", "health" and "movement"
 * rather than twenty separate glyphs.
 */
const CATEGORY_STYLE: Record<string, { icon: keyof typeof Ionicons.glyphMap; tone: Tone }> = {
  [NotificationCategory.TRADING]: { icon: 'pricetag', tone: 'success' },
  [NotificationCategory.HEALTH]: { icon: 'medkit', tone: 'warning' },
  [NotificationCategory.SECURITY]: { icon: 'shield-checkmark', tone: 'danger' },
  [NotificationCategory.MOVEMENT]: { icon: 'navigate', tone: 'info' },
  [NotificationCategory.PROCESSING]: { icon: 'cube', tone: 'processing' },
  [NotificationCategory.ACCOUNT]: { icon: 'person-circle', tone: 'info' },
};

/**
 * Tone to tokens.
 *
 * The `*Text` variants are used for the glyph rather than the raw hue: raw
 * `warning` on a pale tint fails AA, and these icons carry meaning.
 */
function toneTokens(theme: Theme, tone: Tone): { fg: string; bg: string } {
  switch (tone) {
    case 'success':
      return { fg: theme.colors.success, bg: theme.colors.successTint };
    case 'warning':
      return { fg: theme.colors.warningText, bg: theme.colors.warningTint };
    case 'danger':
      return { fg: theme.colors.dangerText, bg: theme.colors.dangerTint };
    case 'processing':
      return { fg: theme.colors.processingDeep, bg: theme.colors.processingTint };
    case 'info':
      return { fg: theme.colors.infoText, bg: theme.colors.infoTint };
  }
}

export default function Notifications() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const { t } = useTranslation();

  const [filter, setFilter] = useState<Filter>('ALL');
  const unreadOnly = filter === 'UNREAD';

  const { data, isLoading, isError, refetch, isRefetching } = useNotifications(unreadOnly);
  const { data: unreadCount = 0 } = useUnreadCount();
  const markRead = useMarkRead();
  const markAllRead = useMarkAllRead();

  const items = useMemo(() => data?.items ?? [], [data]);

  const subtitle =
    unreadCount === 0
      ? t('notifications.subtitleNone')
      : t('notifications.subtitleUnread', { count: unreadCount });

  function open(item: Notification) {
    if (item.readAt === null) markRead.mutate([item.id as Uuid]);
    if (item.deepLink !== null) {
      // Typed routes cannot know a string built at runtime; the link comes from
      // the server and is validated there.
      router.push(item.deepLink as never);
    }
  }

  return (
    <Screen bleed>
      <ScreenHeader
        title={t('notifications.title')}
        subtitle={subtitle}
        onBack={() => router.back()}
        actionIcon={unreadCount > 0 ? 'checkmark-done' : undefined}
        actionLabel={t('notifications.markAllRead')}
        onAction={unreadCount > 0 ? () => markAllRead.mutate() : undefined}
      />

      <View style={styles.filters}>
        <FilterChips<Filter>
          options={[
            { value: 'ALL', label: t('notifications.filterAll'), count: data?.totalCount ?? undefined },
            { value: 'UNREAD', label: t('notifications.filterUnread'), count: unreadCount },
          ]}
          selected={filter}
          onSelect={setFilter}
        />
      </View>

      {isLoading ? (
        <View style={styles.centre}>
          <ActivityIndicator color={theme.colors.actionPrimary} />
        </View>
      ) : isError ? (
        <View style={styles.centre}>
          <EmptyState
            icon="cloud-offline"
            tone="danger"
            title={t('error.OFFLINE.title', { defaultValue: 'Could not load notifications' })}
            description={t('error.OFFLINE.body', {
              defaultValue: 'Check your connection and try again.',
            })}
            actionLabel={t('common.retry')}
            onAction={() => void refetch()}
          />
        </View>
      ) : items.length === 0 ? (
        <View style={styles.centre}>
          <EmptyState
            icon="notifications-off-outline"
            title={t('notifications.emptyTitle')}
            description={t('notifications.emptyBody')}
          />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          onRefresh={() => void refetch()}
          refreshing={isRefetching}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          renderItem={({ item }) => (
            <NotificationRow item={item} onPress={() => open(item)} />
          )}
        />
      )}
    </Screen>
  );
}

function NotificationRow({ item, onPress }: { item: Notification; onPress: () => void }) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();

  const style = CATEGORY_STYLE[item.category] ?? { icon: 'ellipse', tone: 'info' as const };
  const unread = item.readAt === null;
  const { fg, bg } = toneTokens(theme, style.tone);
  const age = relativeTime(item.createdAt);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        unread && { backgroundColor: theme.colors.surfaceSelected },
        pressed && { opacity: 0.7 },
      ]}
    >
      <View style={[styles.icon, { backgroundColor: bg }]}>
        <Ionicons name={style.icon} size={17} color={fg} />
      </View>

      <View style={styles.body}>
        <Text variant={unread ? 'label' : 'body'} numberOfLines={1}>
          {t(item.titleKey, { defaultValue: item.notificationType })}
        </Text>
        <Text variant="caption" color="secondary" numberOfLines={2}>
          {t(item.bodyKey, { ...item.params, defaultValue: '' })}
        </Text>
        <Text variant="micro" color="muted">
          {t(age.key, { count: age.count })}
        </Text>
      </View>

      {unread && <View style={[styles.dot, { backgroundColor: theme.colors.actionPrimary }]} />}
    </Pressable>
  );
}

/**
 * Short relative time, as a key plus a count.
 *
 * Returns the pieces rather than a finished string so the caller does the
 * translating — `t` is awkward to pass around, and i18next needs `count` to
 * pick the right plural form.
 */
function relativeTime(iso: string): { key: string; count: number } {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return { key: 'notifications.justNow', count: 0 };
  if (minutes < 60) return { key: 'notifications.minutesAgo', count: minutes };

  const hours = Math.round(minutes / 60);
  if (hours < 24) return { key: 'notifications.hoursAgo', count: hours };

  return { key: 'notifications.daysAgo', count: Math.round(hours / 24) };
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    filters: {
      paddingVertical: theme.spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border,
    },
    centre: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: theme.screenPadding,
    },
    list: { paddingBottom: theme.spacing.xxl },
    separator: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.colors.border,
      marginLeft: 56,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: theme.spacing.sm,
      paddingHorizontal: theme.screenPadding,
      paddingVertical: theme.spacing.md,
    },
    icon: {
      width: 32,
      height: 32,
      borderRadius: theme.radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    body: { flex: 1, gap: 2 },
    dot: {
      width: 8,
      height: 8,
      borderRadius: theme.radius.pill,
      marginTop: 6,
    },
  });
