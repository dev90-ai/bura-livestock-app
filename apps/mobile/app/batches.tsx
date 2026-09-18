/**
 * Meat batches.
 *
 * Lives outside the processor tab group on purpose. A headless Tabs navigator
 * only registers screens declared as triggers, so a route left inside the
 * group but off the tab list is simply unreachable — and the processor needed
 * that tab for trading. Pushed from the dashboard instead, which also covers
 * the tab bar, as a detail screen should.
 *
 * Each batch carries a database-issued code and the animal it came from. That
 * pairing is the traceability claim: a butcher holding a box marked
 * BRA-B-000042 can be told which animal, which farmer and which ward.
 */

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { FilterChips, ScreenHeader } from '@/components/ui/ListKit';
import { Text } from '@/components/ui/Text';
import { useDispatchBatch, useMeatBatches } from '@/features/processing/useProcessing';
import { useThemedStyles } from '@/theme/ThemeProvider';
import type { Theme } from '@bura/core';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, FlatList, RefreshControl, StyleSheet, View } from 'react-native';

type Filter = 'IN_STORE' | 'DISPATCHED';

export default function ProcessorBatches() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();

  const batches = useMeatBatches();
  const dispatch = useDispatchBatch();

  const [filter, setFilter] = useState<Filter>('IN_STORE');

  const all = batches.data ?? [];
  const groups = useMemo(
    () => ({
      inStore: all.filter((b) => b.dispatchedAt === null),
      dispatched: all.filter((b) => b.dispatchedAt !== null),
    }),
    [all],
  );

  const visible = filter === 'IN_STORE' ? groups.inStore : groups.dispatched;

  const totalWeight = useMemo(
    () => visible.reduce((sum, b) => sum + b.weightKg, 0),
    [visible],
  );

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Batches"
        onBack={() => router.back()}
        subtitle={
          groups.inStore.length === 0
            ? 'Nothing in store'
            : `${groups.inStore.length} batch${groups.inStore.length === 1 ? '' : 'es'} in store`
        }
      />

      <View style={styles.controls}>
        <FilterChips
          selected={filter}
          onSelect={setFilter}
          options={[
            { value: 'IN_STORE', label: 'In store', count: groups.inStore.length },
            { value: 'DISPATCHED', label: 'Dispatched', count: groups.dispatched.length },
          ]}
        />
      </View>

      <FlatList
        data={visible}
        keyExtractor={(b) => b.id}
        contentContainerStyle={visible.length === 0 ? styles.emptyWrap : styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={batches.isRefetching}
            onRefresh={() => void batches.refetch()}
          />
        }
        renderItem={({ item }) => (
          <Card style={styles.card} onPress={() => router.push(`/animal/${item.animalCode}`)}>
            <View style={styles.header}>
              <View style={styles.headerText}>
                <Text variant="bodyLarge">{item.batchCode}</Text>
                <Text variant="caption" color="muted">
                  from {item.animalCode} · {titleCase(item.productType)}
                </Text>
              </View>
              <Text variant="numeric">{item.weightKg} kg</Text>
            </View>

            <Text variant="caption" color="muted" style={styles.detail}>
              {titleCase(item.storageCondition)}
              {item.destinationName === null ? '' : ` · for ${item.destinationName}`}
              {item.dispatchedAt === null
                ? ''
                : ` · dispatched ${new Date(item.dispatchedAt).toLocaleDateString('en-KE')}`}
            </Text>

            {item.dispatchedAt === null && (
              <Button
                label="Dispatch"
                size="medium"
                icon="send-outline"
                variant="processing"
                disabled={dispatch.isPending}
                onPress={() =>
                  Alert.alert(
                    'Dispatch this batch?',
                    `${item.batchCode} will be recorded as leaving the facility${
                      item.destinationName === null ? '' : ` for ${item.destinationName}`
                    }. This cannot be undone.`,
                    [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Dispatch',
                        onPress: () =>
                          dispatch.mutate(
                            {
                              batchId: item.id,
                              destinationType: item.destinationType,
                              destinationName: item.destinationName,
                            },
                            {
                              onError: (error) =>
                                Alert.alert('Could not dispatch it', error.message),
                            },
                          ),
                      },
                    ],
                  )
                }
                style={styles.action}
              />
            )}
          </Card>
        )}
        ListEmptyComponent={
          <EmptyState
            icon="cube-outline"
            title={filter === 'IN_STORE' ? 'No batches in store' : 'Nothing dispatched yet'}
            description="A batch is created from a carcass that has passed post-mortem inspection. It gets its own code, and that code traces back to the animal."
          />
        }
        ListFooterComponent={
          visible.length > 0 ? (
            <Text variant="caption" color="muted" align="center" style={styles.footer}>
              {visible.length} batches · {totalWeight.toFixed(2)} kg
            </Text>
          ) : null
        }
      />
    </View>
  );
}

function titleCase(value: string): string {
  const words = value.replace(/_/g, ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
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
    card: { marginBottom: theme.spacing.md },
    header: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.sm },
    headerText: { flex: 1 },
    detail: { marginTop: theme.spacing.xs },
    action: { marginTop: theme.spacing.md },
    footer: { paddingVertical: theme.spacing.lg },
  });
