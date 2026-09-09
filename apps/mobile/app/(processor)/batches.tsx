/**
 * Processor — meat batches.
 *
 * Each batch resolves to exactly one source animal. That non-nullable link is
 * what makes the consumer-facing trace possible, so the source code is shown on
 * every row rather than buried in a detail screen.
 *
 * Yield is live weight to processed weight, which is the number a processor
 * benchmarks facilities and breeds on.
 */

import { BATCHES, type BatchRow } from '@/api/mock/records';
import { EmptyState } from '@/components/ui/EmptyState';
import { FilterChips, ScreenHeader, SearchBar } from '@/components/ui/ListKit';
import { RecordRow } from '@/components/ui/RecordRow';
import { Text } from '@/components/ui/Text';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import type { Theme } from '@bura/core';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

type Filter = 'ALL' | 'READY' | 'DISPATCHED';

export default function ProcessorBatches() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('ALL');

  const counts = useMemo(
    () => ({
      ALL: BATCHES.length,
      READY: BATCHES.filter((b) => b.ready).length,
      DISPATCHED: BATCHES.filter((b) => !b.ready).length,
    }),
    [],
  );

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return BATCHES.filter((b) => {
      if (needle !== '') {
        const hay = [b.code, b.animal.code, b.destination].join(' ').toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      if (filter === 'READY') return b.ready;
      if (filter === 'DISPATCHED') return !b.ready;
      return true;
    });
  }, [query, filter]);

  const averageYield = useMemo(() => {
    if (BATCHES.length === 0) return 0;
    const total = BATCHES.reduce((sum, b) => sum + b.yieldPercent, 0);
    return Math.round((total / BATCHES.length) * 10) / 10;
  }, []);

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Meat batches"
        subtitle={`${BATCHES.length} batches · ${averageYield}% average yield`}
      />

      <View style={styles.controls}>
        <SearchBar
          value={query}
          onChangeText={setQuery}
          placeholder="Search by batch, animal or destination"
        />
        <FilterChips
          selected={filter}
          onSelect={setFilter}
          options={[
            { value: 'ALL', label: 'All', count: counts.ALL },
            { value: 'READY', label: 'Ready', count: counts.READY },
            { value: 'DISPATCHED', label: 'Dispatched', count: counts.DISPATCHED },
          ]}
        />
      </View>

      <FlatList
        data={visible}
        keyExtractor={(b) => b.code}
        renderItem={({ item }) => <BatchListRow batch={item} />}
        contentContainerStyle={visible.length === 0 ? styles.emptyWrap : undefined}
        ListEmptyComponent={
          <EmptyState
            icon="cube-outline"
            title="No batches yet"
            description="A batch is created once an animal has passed post-mortem inspection. It can never exist without a source animal."
          />
        }
        ListFooterComponent={
          visible.length > 0 ? (
            <View style={styles.note}>
              <Ionicons name="git-network-outline" size={14} color={theme.colors.textMuted} />
              <Text variant="caption" color="secondary" style={styles.noteText}>
                Every batch carries a non-nullable link to one source animal, which is what
                lets a consumer scan a package and trace it back to the farm.
              </Text>
            </View>
          ) : null
        }
      />
    </View>
  );

  function BatchListRow({ batch }: { batch: BatchRow }) {
    return (
      <RecordRow
        title={batch.code}
        subtitle={`from ${batch.animal.code} · ${batch.animal.breedName ?? ''}`}
        meta={`${batch.liveKg} kg live → ${batch.processedKg} kg · ${batch.yieldPercent}% yield · ${batch.destination}`}
        icon="cube"
        tone={batch.ready ? 'success' : 'earth'}
        value={`${batch.processedKg} kg`}
        valueCaption={batch.ready ? 'ready' : 'dispatched'}
        onPress={() => router.push(`/animal/${batch.animal.code}`)}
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
    note: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
      margin: theme.screenPadding,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.surfaceSelected,
    },
    noteText: { flex: 1 },
  });
