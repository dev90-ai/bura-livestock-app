/**
 * Trader — stock on hand.
 *
 * What this trader owns, and where each animal stands.
 *
 * There is no List for sale here. A sale by a farmer is the end of an animal's
 * journey through the marketplace: farmer to trader, or farmer to processor,
 * and no trading between the two. So a trader's stock is a record of what they
 * hold rather than a shop front, and anything they do with it afterwards
 * happens off the platform.
 *
 * The screen still earns its place — Purchases lists the sales, this lists the
 * animals, and they are not the same question. "What did I pay for" and "what
 * am I holding" diverge the moment a sale is agreed but the animal has not
 * arrived.
 */

import { EmptyState } from '@/components/ui/EmptyState';
import { FilterChips, ScreenHeader } from '@/components/ui/ListKit';
import { Text } from '@/components/ui/Text';
import { AnimalRow } from '@/components/livestock/AnimalRow';
import { useMyAnimals } from '@/features/livestock/useLivestock';
import { useThemedStyles } from '@/theme/ThemeProvider';
import { AnimalStatus, type Theme } from '@bura/core';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

type Filter = 'HOLDING' | 'GONE';

export default function TraderStock() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();

  const herd = useMyAnimals();
  const [filter, setFilter] = useState<Filter>('HOLDING');

  const rows = herd.data ?? [];

  const groups = useMemo(() => {
    // Out of this trader's hands: at a facility, or out of the food chain.
    const gone = rows.filter(
      (a) =>
        a.status === AnimalStatus.RECEIVED ||
        a.status === AnimalStatus.SLAUGHTERED ||
        a.status === AnimalStatus.PROCESSED ||
        a.status === AnimalStatus.FLAGGED ||
        a.status === AnimalStatus.DECEASED ||
        a.status === AnimalStatus.STOLEN,
    );
    const goneIds = new Set(gone.map((a) => a.id));
    return { holding: rows.filter((a) => !goneIds.has(a.id)), gone };
  }, [rows]);

  const visible = filter === 'HOLDING' ? groups.holding : groups.gone;

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="My stock"
        subtitle={
          groups.holding.length === 0
            ? 'No animals on hand'
            : `${groups.holding.length} animal${groups.holding.length === 1 ? '' : 's'} on hand`
        }
      />

      <View style={styles.controls}>
        <FilterChips
          selected={filter}
          onSelect={setFilter}
          options={[
            { value: 'HOLDING', label: 'On hand', count: groups.holding.length },
            { value: 'GONE', label: 'Moved on', count: groups.gone.length },
          ]}
        />
      </View>

      <FlatList
        data={visible}
        keyExtractor={(a) => a.id}
        contentContainerStyle={visible.length === 0 ? styles.emptyWrap : styles.listContent}
        refreshControl={
          <RefreshControl refreshing={herd.isRefetching} onRefresh={() => void herd.refetch()} />
        }
        renderItem={({ item }) => (
          <AnimalRow
            animal={{ ...item, price: null }}
            onPress={() => router.push(`/animal/${item.code}`)}
          />
        )}
        ListEmptyComponent={
          <EmptyState
            icon="cube-outline"
            title={filter === 'HOLDING' ? 'No stock on hand' : 'Nothing has moved on yet'}
            description={
              filter === 'HOLDING'
                ? 'Animals you buy appear here once the seller has handed them over and you have confirmed they arrived.'
                : 'Animals that reach a processing facility, or are taken out of the food chain, are listed here.'
            }
            actionLabel={filter === 'HOLDING' ? 'Browse the marketplace' : undefined}
            onAction={filter === 'HOLDING' ? () => router.push('/(trader)/market') : undefined}
          />
        }
        ListFooterComponent={
          visible.length > 0 ? (
            <Text variant="caption" color="muted" align="center" style={styles.footer}>
              {visible.length} animal{visible.length === 1 ? '' : 's'}
            </Text>
          ) : null
        }
      />
    </View>
  );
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
    listContent: { padding: theme.screenPadding },
    emptyWrap: { flexGrow: 1 },
    footer: { paddingVertical: theme.spacing.lg },
  });
