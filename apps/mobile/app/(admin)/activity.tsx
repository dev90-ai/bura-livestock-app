/**
 * Administrator — the county-wide audit trail.
 *
 * Every act recorded against every animal, newest first. This is the screen an
 * administrator opens when somebody disputes what happened: who verified an
 * animal, who accepted an offer, when a carcass passed inspection.
 *
 * It used to read a fixture on the device — which held nothing, so the trail
 * was permanently empty while the county register filled up behind it. It now
 * reads the traceability events themselves, which an administrator can see in
 * full precisely because disputes are their job.
 */

import { EmptyState } from '@/components/ui/EmptyState';
import { FilterChips, ScreenHeader, SearchBar } from '@/components/ui/ListKit';
import { RecordRow } from '@/components/ui/RecordRow';
import { Text } from '@/components/ui/Text';
import { describeEvent, useRecentActivity } from '@/features/livestock/useLivestock';
import { useThemedStyles } from '@/theme/ThemeProvider';
import type { ActivityItem } from '@/api/livestock';
import type { Theme } from '@bura/core';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

/**
 * Grouped by what an administrator is usually looking for, not by event name.
 *
 * "Who has been trading" and "what has the vet done" are questions; the
 * underlying event types are an implementation detail of the trail.
 */
type Filter = 'ALL' | 'REGISTRATION' | 'HEALTH' | 'TRADE' | 'PROCESSING';

const GROUPS: Readonly<Record<Exclude<Filter, 'ALL'>, readonly string[]>> = {
  REGISTRATION: ['REGISTERED', 'PHOTO_ADDED', 'ARCHIVED'],
  HEALTH: [
    'VERIFIED',
    'VERIFICATION_REJECTED',
    'VACCINATED',
    'TREATED',
    'HEALTH_RECORD_ADDED',
    'FLAGGED',
    'ANTE_MORTEM_INSPECTION',
    'POST_MORTEM_INSPECTION',
  ],
  TRADE: [
    'LISTED_FOR_SALE',
    'LISTING_UPDATED',
    'LISTING_WITHDRAWN',
    'OFFER_RECEIVED',
    'OFFER_ACCEPTED',
    'PAYMENT_CONFIRMED',
    'OWNERSHIP_TRANSFERRED',
  ],
  PROCESSING: [
    'RECEIVED_AT_FACILITY',
    'SLAUGHTERED',
    'MEAT_BATCH_CREATED',
    'PROCESSED',
    'DISPATCHED',
    'IN_TRANSIT',
  ],
};

function groupOf(eventType: string): Exclude<Filter, 'ALL'> | null {
  for (const [group, types] of Object.entries(GROUPS)) {
    if (types.includes(eventType)) return group as Exclude<Filter, 'ALL'>;
  }
  return null;
}

export default function AdminActivity() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();

  // Deliberately deep: this is the audit trail, not a dashboard summary.
  const trail = useRecentActivity(200);
  const rows = trail.data ?? [];

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('ALL');

  const counts = useMemo(
    () => ({
      ALL: rows.length,
      REGISTRATION: rows.filter((r) => groupOf(r.eventType) === 'REGISTRATION').length,
      HEALTH: rows.filter((r) => groupOf(r.eventType) === 'HEALTH').length,
      TRADE: rows.filter((r) => groupOf(r.eventType) === 'TRADE').length,
      PROCESSING: rows.filter((r) => groupOf(r.eventType) === 'PROCESSING').length,
    }),
    [rows],
  );

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (filter !== 'ALL' && groupOf(row.eventType) !== filter) return false;
      if (needle === '') return true;
      const hay = [row.animalCode, row.actorName, row.eventType]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(needle);
    });
  }, [rows, query, filter]);

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Activity"
        subtitle={
          rows.length === 0 ? 'Nothing recorded yet' : `${rows.length} events across the county`
        }
      />

      <View style={styles.controls}>
        <SearchBar
          value={query}
          onChangeText={setQuery}
          placeholder="Search by animal or person"
        />
        <FilterChips
          selected={filter}
          onSelect={setFilter}
          options={[
            { value: 'ALL', label: 'All', count: counts.ALL },
            { value: 'REGISTRATION', label: 'Registration', count: counts.REGISTRATION },
            { value: 'HEALTH', label: 'Health', count: counts.HEALTH },
            { value: 'TRADE', label: 'Trade', count: counts.TRADE },
            { value: 'PROCESSING', label: 'Processing', count: counts.PROCESSING },
          ]}
        />
      </View>

      <FlatList
        data={visible}
        keyExtractor={(row) => row.id}
        refreshControl={
          <RefreshControl refreshing={trail.isRefetching} onRefresh={() => void trail.refetch()} />
        }
        renderItem={({ item }) => <ActivityListRow row={item} />}
        initialNumToRender={15}
        contentContainerStyle={visible.length === 0 ? styles.emptyWrap : undefined}
        ListEmptyComponent={
          <EmptyState
            icon="time-outline"
            title={rows.length === 0 ? 'Nothing recorded yet' : 'Nothing matches'}
            description={
              rows.length === 0
                ? 'Every act against an animal is recorded here — registrations, inspections, sales and processing — as they happen.'
                : 'Try another filter or a different search.'
            }
          />
        }
        ListFooterComponent={
          visible.length > 0 ? (
            <Text variant="caption" color="muted" align="center" style={styles.footer}>
              {visible.length} events
            </Text>
          ) : null
        }
      />
    </View>
  );

  function ActivityListRow({ row }: { row: ActivityItem }) {
    const { icon, title, tone } = describeEvent(row);

    return (
      <RecordRow
        title={title}
        subtitle={row.actorName ?? 'Unknown'}
        meta={new Date(row.occurredAt).toLocaleString('en-KE')}
        icon={icon}
        tone={tone}
        onPress={
          row.animalCode === null ? undefined : () => router.push(`/animal/${row.animalCode}`)
        }
      />
    );
  }
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.colors.background },
    controls: {
      paddingHorizontal: theme.screenPadding,
      paddingTop: theme.spacing.sm,
      backgroundColor: theme.colors.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border,
    },
    emptyWrap: { flexGrow: 1 },
    footer: { paddingVertical: theme.spacing.lg },
  });
