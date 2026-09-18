/**
 * Processor — the floor.
 *
 * Every animal at the facility and what has to happen to it next. The stage
 * order is a database rule: an animal cannot be slaughtered before a vet has
 * passed it, and a carcass cannot be batched before a vet has passed that. So
 * this screen shows the button for exactly one stage at a time, and shows who
 * the facility is waiting on when the next move is not theirs.
 *
 * Waiting on the vet is stated plainly rather than left as a greyed-out
 * button. "Awaiting ante-mortem inspection" tells a manager who to ring; a
 * disabled button tells them the app is broken.
 */

import { BatchDialog, SlaughterDialog } from '@/components/processing/StageDialogs';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { FilterChips, ScreenHeader } from '@/components/ui/ListKit';
import { StatusPill } from '@/components/ui/StatusPill';
import { Text } from '@/components/ui/Text';
import {
  nextStageFor,
  useCreateBatch,
  useProcessingRecords,
  useRecordSlaughter,
} from '@/features/processing/useProcessing';
import { useThemedStyles } from '@/theme/ThemeProvider';
import type { ProcessingRow } from '@/api/processing';
import {
  PROCESSING_STATUS_PRESENTATION,
  type ProcessingStatus,
  type Theme,
} from '@bura/core';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, FlatList, RefreshControl, StyleSheet, View } from 'react-native';

type Filter = 'ACTIVE' | 'WAITING_VET' | 'DONE';

export default function ProcessorFloor() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();

  const records = useProcessingRecords();
  const slaughter = useRecordSlaughter();
  const batch = useCreateBatch();

  const [filter, setFilter] = useState<Filter>('ACTIVE');
  const [slaughtering, setSlaughtering] = useState<ProcessingRow | null>(null);
  const [batching, setBatching] = useState<ProcessingRow | null>(null);

  const all = records.data ?? [];

  const groups = useMemo(() => {
    const waitingVet = all.filter((r) => nextStageFor(r).actor === 'VET');
    const done = all.filter(
      (r) =>
        r.status === 'DISPATCHED' ||
        r.status === 'ANTE_MORTEM_REJECTED' ||
        r.status === 'POST_MORTEM_CONDEMNED',
    );
    const doneIds = new Set(done.map((r) => r.id));
    const active = all.filter((r) => !doneIds.has(r.id));
    return { active, waitingVet, done };
  }, [all]);

  const visible =
    filter === 'ACTIVE' ? groups.active : filter === 'WAITING_VET' ? groups.waitingVet : groups.done;

  const fail = (error: Error) => Alert.alert('Could not do that', error.message);

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Processing"
        subtitle={
          groups.active.length === 0
            ? 'Nothing on the floor'
            : `${groups.active.length} in progress`
        }
      />

      <View style={styles.controls}>
        <FilterChips
          selected={filter}
          onSelect={setFilter}
          options={[
            { value: 'ACTIVE', label: 'On the floor', count: groups.active.length },
            { value: 'WAITING_VET', label: 'With the vet', count: groups.waitingVet.length },
            { value: 'DONE', label: 'Finished', count: groups.done.length },
          ]}
        />
      </View>

      <FlatList
        data={visible}
        keyExtractor={(r) => r.id}
        contentContainerStyle={visible.length === 0 ? styles.emptyWrap : styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={records.isRefetching}
            onRefresh={() => void records.refetch()}
          />
        }
        renderItem={({ item }) => {
          const stage = nextStageFor(item);
          return (
            <Card style={styles.card} onPress={() => router.push(`/animal/${item.animalCode}`)}>
              <View style={styles.header}>
                <View style={styles.headerText}>
                  <Text variant="bodyLarge">{item.animalCode}</Text>
                  <Text variant="caption" color="muted">
                    {item.breedName ?? item.speciesKey.toLowerCase()} · in since{' '}
                    {new Date(item.receivedAt).toLocaleDateString('en-KE')}
                  </Text>
                </View>
                <StatusPill
                  presentation={PROCESSING_STATUS_PRESENTATION[item.status as ProcessingStatus]}
                  size="small"
                />
              </View>

              {item.carcassWeightKg !== null && (
                <Text variant="caption" color="muted" style={styles.detail}>
                  Carcass {item.carcassWeightKg} kg
                  {item.carcassGrade === null ? '' : ` · ${titleCase(item.carcassGrade)}`}
                  {item.slaughterMethod === null ? '' : ` · ${titleCase(item.slaughterMethod)}`}
                </Text>
              )}

              {item.status === 'ANTE_MORTEM_PASSED' && (
                <Button
                  label="Record slaughter"
                  size="medium"
                  icon="cut-outline"
                  variant="processing"
                  onPress={() => setSlaughtering(item)}
                  disabled={slaughter.isPending}
                  style={styles.action}
                />
              )}

              {item.status === 'POST_MORTEM_PASSED' && (
                <Button
                  label="Create a batch"
                  size="medium"
                  icon="cube-outline"
                  variant="processing"
                  onPress={() => setBatching(item)}
                  disabled={batch.isPending}
                  style={styles.action}
                />
              )}

              {stage.actor === 'VET' && (
                <Text variant="caption" color="warning" style={styles.action}>
                  Awaiting {stage.label.toLowerCase()} by a veterinary officer.
                </Text>
              )}

              {stage.actor === 'NONE' && item.status !== 'DISPATCHED' && (
                <Text variant="caption" color="danger" style={styles.action}>
                  {stage.label}. This carcass does not enter the food chain.
                </Text>
              )}
            </Card>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            icon="business-outline"
            title={filter === 'ACTIVE' ? 'Nothing on the floor' : 'Nothing here'}
            description="Book an animal in from the Intake tab to start its processing record. Each stage is recorded against the animal it came from."
          />
        }
      />

      <SlaughterDialog
        visible={slaughtering !== null}
        animalCode={slaughtering?.animalCode ?? ''}
        busy={slaughter.isPending}
        onCancel={() => setSlaughtering(null)}
        onConfirm={(method, carcassWeightKg, grade) => {
          if (slaughtering === null) return;
          slaughter.mutate(
            { processingId: slaughtering.id, method, carcassWeightKg, grade },
            {
              onSuccess: () => setSlaughtering(null),
              onError: (error) => {
                setSlaughtering(null);
                fail(error);
              },
            },
          );
        }}
      />

      <BatchDialog
        visible={batching !== null}
        animalCode={batching?.animalCode ?? ''}
        busy={batch.isPending}
        onCancel={() => setBatching(null)}
        onConfirm={(input) => {
          if (batching === null) return;
          batch.mutate(
            { processingId: batching.id, ...input },
            {
              onSuccess: () => setBatching(null),
              onError: (error) => {
                setBatching(null);
                fail(error);
              },
            },
          );
        }}
      />
    </View>
  );
}

/** ANTE_MORTEM_PASSED -> "Ante mortem passed". */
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
  });
