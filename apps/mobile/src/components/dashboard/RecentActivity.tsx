/**
 * The dashboard activity feed, fed by the real traceability trail.
 *
 * Shared by all five roles so there is one place the wording lives, and — more
 * to the point — one place that can be empty. Each dashboard previously carried
 * its own hardcoded list, which meant an account with nothing in it still
 * displayed four events naming animals that did not exist.
 *
 * What a role sees follows row level security on the events themselves: a
 * farmer sees their own animals' history, a veterinary officer sees the county.
 */

import { ActivityFeed, SectionHeader } from '@/components/dashboard/Section';
import { Text } from '@/components/ui/Text';
import { describeEvent, useRecentActivity } from '@/features/livestock/useLivestock';
import { useThemedStyles } from '@/theme/ThemeProvider';
import type { Theme } from '@bura/core';
import { StyleSheet, View } from 'react-native';

/** Short relative time. An inbox-style feed reads better than timestamps. */
function ago(iso: string): string {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export interface RecentActivityProps {
  /** Shown when nothing has happened yet, phrased for the role reading it. */
  readonly emptyHint: string;
  readonly onSeeAll?: () => void;
}

export function RecentActivity({ emptyHint, onSeeAll }: RecentActivityProps) {
  const styles = useThemedStyles(createStyles);
  const { data: items = [], isLoading } = useRecentActivity();

  return (
    <>
      <SectionHeader
        title="Recent activity"
        actionLabel={items.length > 0 && onSeeAll !== undefined ? 'See all' : undefined}
        onAction={onSeeAll}
      />

      {isLoading ? null : items.length === 0 ? (
        <View style={styles.empty}>
          <Text variant="body" color="secondary">
            Nothing yet.
          </Text>
          <Text variant="caption" color="muted">
            {emptyHint}
          </Text>
        </View>
      ) : (
        <ActivityFeed
          items={items.map((item) => {
            const described = describeEvent(item);
            return {
              id: item.id,
              icon: described.icon,
              title: described.title,
              meta:
                item.actorName === null
                  ? ago(item.occurredAt)
                  : `${item.actorName} · ${ago(item.occurredAt)}`,
              tone: described.tone,
            };
          })}
        />
      )}
    </>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    empty: {
      gap: 2,
      padding: theme.spacing.lg,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.border,
      alignItems: 'center',
    },
  });
