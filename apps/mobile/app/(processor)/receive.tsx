/**
 * Processor — intake.
 *
 * Stock the facility has bought but not yet booked in. Receiving is the moment
 * an animal becomes the abattoir's responsibility, and it is what puts the
 * animal in front of a veterinary officer for ante-mortem inspection.
 *
 * The list is derived from the caller's own herd rather than from a separate
 * "deliveries" table: a processor owns what it has bought, and anything owned
 * but not yet at the facility is, by definition, expected.
 */

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ListKit';
import { StatusPill } from '@/components/ui/StatusPill';
import { Text } from '@/components/ui/Text';
import { useMyAnimals } from '@/features/livestock/useLivestock';
import { useProcessingRecords, useReceiveAnimal } from '@/features/processing/useProcessing';
import { useThemedStyles } from '@/theme/ThemeProvider';
import type { LivestockRow } from '@/api/livestock';
import {
  ANIMAL_STATUS_PRESENTATION,
  AnimalStatus,
  type AnimalStatus as AnimalStatusType,
  type Theme,
} from '@bura/core';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Alert, FlatList, RefreshControl, StyleSheet, View } from 'react-native';

export default function ProcessorReceive() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();

  const herd = useMyAnimals();
  const { data: records = [] } = useProcessingRecords();
  const receive = useReceiveAnimal();

  // Anything already booked in has a processing record; everything else the
  // facility owns is still expected at the gate.
  const expected = useMemo(() => {
    const bookedIn = new Set(records.map((r) => r.animalId));
    return (herd.data ?? []).filter(
      (a) =>
        !bookedIn.has(a.id) &&
        a.status !== AnimalStatus.FLAGGED &&
        a.status !== AnimalStatus.PROCESSED &&
        a.status !== AnimalStatus.SLAUGHTERED,
    );
  }, [herd.data, records]);

  const book = (animal: LivestockRow) => {
    Alert.alert(
      'Receive this animal?',
      `${animal.code} will be booked in and a veterinary officer will be asked for an ante-mortem inspection.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Receive',
          onPress: () =>
            receive.mutate(
              { animalId: animal.id, notes: null },
              {
                onError: (error) =>
                  Alert.alert('Could not receive it', error.message),
              },
            ),
        },
      ],
    );
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Intake"
        subtitle={
          expected.length === 0
            ? 'Nothing expected at the gate'
            : `${expected.length} animal${expected.length === 1 ? '' : 's'} to book in`
        }
      />

      <FlatList
        data={expected}
        keyExtractor={(a) => a.id}
        contentContainerStyle={expected.length === 0 ? styles.emptyWrap : styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={herd.isRefetching}
            onRefresh={() => void herd.refetch()}
          />
        }
        renderItem={({ item }) => (
          <Card style={styles.card} onPress={() => router.push(`/animal/${item.code}`)}>
            <View style={styles.header}>
              <View style={styles.headerText}>
                <Text variant="bodyLarge">{item.code}</Text>
                <Text variant="caption" color="muted">
                  {item.breedName ?? item.speciesKey.toLowerCase()}
                  {item.weightKg === null ? '' : ` · ${item.weightKg} kg`}
                </Text>
              </View>
              <StatusPill
                presentation={ANIMAL_STATUS_PRESENTATION[item.status as AnimalStatusType]}
                size="small"
              />
            </View>

            <Button
              label="Receive at facility"
              size="medium"
              icon="enter-outline"
              variant="processing"
              onPress={() => book(item)}
              disabled={receive.isPending}
              style={styles.action}
            />
          </Card>
        )}
        ListEmptyComponent={
          <EmptyState
            icon="enter-outline"
            title="Nothing to book in"
            description="Animals you buy on the marketplace appear here once the seller hands them over. Book one in to start its processing record."
            actionLabel="Browse the marketplace"
            onAction={() => router.push('/(processor)/market')}
          />
        }
      />
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.colors.background },
    listContent: { padding: theme.screenPadding },
    emptyWrap: { flexGrow: 1 },
    card: { marginBottom: theme.spacing.md },
    header: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.sm },
    headerText: { flex: 1 },
    action: { marginTop: theme.spacing.md },
  });
