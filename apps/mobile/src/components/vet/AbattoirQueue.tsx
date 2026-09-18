/**
 * The veterinary queue at the facilities.
 *
 * Meat inspection is a public health duty rather than a service to whichever
 * abattoir is paying, so an officer sees every facility rather than one. The
 * policies decide that; this only renders it.
 *
 * Which stage is being asked for is derived from the record's own state --
 * RECEIVED wants an ante mortem, SLAUGHTERED wants a post mortem -- so the
 * officer is never offered a judgement the database would refuse.
 */

import { InspectionDialog } from '@/components/processing/StageDialogs';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Text } from '@/components/ui/Text';
import { useRecordInspection } from '@/features/processing/useProcessing';
import { useThemedStyles } from '@/theme/ThemeProvider';
import type { ProcessingRow } from '@/api/processing';
import type { Theme } from '@bura/core';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, StyleSheet, View } from 'react-native';

export interface AbattoirQueueProps {
  readonly records: readonly ProcessingRow[];
}

export function AbattoirQueue({ records }: AbattoirQueueProps) {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();

  const inspect = useRecordInspection();
  const [target, setTarget] = useState<ProcessingRow | null>(null);

  const stageOf = (record: ProcessingRow): 'ANTE_MORTEM' | 'POST_MORTEM' =>
    record.status === 'RECEIVED' ? 'ANTE_MORTEM' : 'POST_MORTEM';

  return (
    <>
      <FlatList
        data={records}
        keyExtractor={(r) => r.id}
        contentContainerStyle={records.length === 0 ? styles.emptyWrap : styles.listContent}
        renderItem={({ item }) => {
          const stage = stageOf(item);
          const ante = stage === 'ANTE_MORTEM';

          return (
            <Card style={styles.card} onPress={() => router.push(`/animal/${item.animalCode}`)}>
              <View style={styles.header}>
                <View style={styles.headerText}>
                  <Text variant="bodyLarge">{item.animalCode}</Text>
                  <Text variant="caption" color="muted">
                    {item.breedName ?? item.speciesKey.toLowerCase()} · at{' '}
                    {item.processorName ?? 'a facility'}
                  </Text>
                </View>
              </View>

              <Text variant="caption" color="warning" style={styles.stage}>
                {ante ? 'Ante-mortem inspection due' : 'Post-mortem inspection due'}
              </Text>

              {!ante && item.carcassWeightKg !== null && (
                <Text variant="caption" color="muted">
                  Carcass {item.carcassWeightKg} kg
                  {item.slaughteredAt === null
                    ? ''
                    : ` · slaughtered ${new Date(item.slaughteredAt).toLocaleDateString('en-KE')}`}
                </Text>
              )}

              <Button
                label={ante ? 'Inspect before slaughter' : 'Inspect the carcass'}
                size="medium"
                icon="medkit-outline"
                onPress={() => setTarget(item)}
                disabled={inspect.isPending}
                style={styles.action}
              />
            </Card>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            icon="checkmark-done-outline"
            title="No inspections due"
            description="Nothing is waiting on you at a facility. Animals appear here when a processor books one in, and again after slaughter."
          />
        }
      />

      <InspectionDialog
        visible={target !== null}
        animalCode={target?.animalCode ?? ''}
        stage={target === null ? 'ANTE_MORTEM' : stageOf(target)}
        busy={inspect.isPending}
        onCancel={() => setTarget(null)}
        onConfirm={(result, notes) => {
          if (target === null) return;
          inspect.mutate(
            { processingId: target.id, stage: stageOf(target), result, notes },
            {
              onSuccess: () => setTarget(null),
              onError: (error) => {
                setTarget(null);
                Alert.alert('Could not record it', error.message);
              },
            },
          );
        }}
      />
    </>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    listContent: { padding: theme.screenPadding },
    emptyWrap: { flexGrow: 1 },
    card: { marginBottom: theme.spacing.md },
    header: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.sm },
    headerText: { flex: 1 },
    stage: { marginTop: theme.spacing.sm },
    action: { marginTop: theme.spacing.md },
  });
