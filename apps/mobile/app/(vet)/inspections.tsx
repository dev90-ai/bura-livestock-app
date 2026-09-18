/**
 * Veterinary officer — inspection queue.
 *
 * Requested first, because that is the backlog. An animal cannot be listed for
 * sale or slaughtered until an officer clears it, so this queue is the gate
 * the whole chain waits on.
 */

import { useCountyAnimals } from '@/features/livestock/useLivestock';
import { AbattoirQueue } from '@/components/vet/AbattoirQueue';
import { useAwaitingInspection } from '@/features/processing/useProcessing';
import type { LivestockRow } from '@/api/livestock';
import { AnimalStatus, VerificationStatus } from '@bura/core';
import { EmptyState } from '@/components/ui/EmptyState';
import { FilterChips, ScreenHeader, SearchBar } from '@/components/ui/ListKit';
import { RecordRow } from '@/components/ui/RecordRow';
import { Text } from '@/components/ui/Text';
import { useThemedStyles } from '@/theme/ThemeProvider';
import type { Theme } from '@bura/core';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

type Filter = 'REQUESTED' | 'SCHEDULED' | 'COMPLETED' | 'REJECTED';

/**
 * Two kinds of inspection, one officer.
 *
 * Farm verification is what lets an animal be sold; meat inspection is what
 * lets a carcass be eaten. They are the same duty at two ends of the chain, so
 * they share a screen rather than hiding one of them in a tab the officer has
 * to remember exists.
 */
type Mode = 'FARM' | 'ABATTOIR';

export default function VetInspections() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();

  const { data: animals = [] } = useCountyAnimals();
  const { data: atFacility = [] } = useAwaitingInspection();
  const [mode, setMode] = useState<Mode>('FARM');

  /**
   * The queue, derived from each animal's own state.
   *
   * There is no separate inspection record yet: an animal either awaits a
   * decision, carries one, or has been rejected. Deriving the queue from the
   * animal keeps the two from ever disagreeing.
   */
  const stateOf = (a: LivestockRow): Filter =>
    a.status === AnimalStatus.FLAGGED ||
    a.verificationStatus === VerificationStatus.REJECTED
      ? 'REJECTED'
      : a.verificationStatus === VerificationStatus.VERIFIED
        ? 'COMPLETED'
        : a.verificationStatus === VerificationStatus.PENDING
          ? 'SCHEDULED'
          : 'REQUESTED';

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('REQUESTED');

  const counts = useMemo(
    () => ({
      REQUESTED: animals.filter((a) => stateOf(a) === 'REQUESTED').length,
      SCHEDULED: animals.filter((a) => stateOf(a) === 'SCHEDULED').length,
      COMPLETED: animals.filter((a) => stateOf(a) === 'COMPLETED').length,
      REJECTED: animals.filter((a) => stateOf(a) === 'REJECTED').length,
    }),
    [animals],
  );

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return animals.filter((a) => {
      if (stateOf(a) !== filter) return false;
      if (needle === '') return true;
      const hay = [a.code, a.breedName, a.ownerName, a.wardName]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(needle);
    });
  }, [animals, query, filter]);

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Inspections"
        subtitle={`${counts.REQUESTED + atFacility.length} waiting on you`}
      />

      <View style={styles.controls}>
        <FilterChips
          selected={mode}
          onSelect={setMode}
          options={[
            { value: 'FARM', label: 'On the farm', count: counts.REQUESTED },
            { value: 'ABATTOIR', label: 'At the abattoir', count: atFacility.length },
          ]}
        />
      </View>

      {mode === 'ABATTOIR' ? (
        <AbattoirQueue records={atFacility} />
      ) : (
      <>
      <View style={styles.controls}>
        <SearchBar
          value={query}
          onChangeText={setQuery}
          placeholder="Search by animal, farmer or ward"
        />
        <FilterChips
          selected={filter}
          onSelect={setFilter}
          options={[
            { value: 'REQUESTED', label: 'Requested', count: counts.REQUESTED },
            { value: 'SCHEDULED', label: 'Scheduled', count: counts.SCHEDULED },
            { value: 'COMPLETED', label: 'Completed', count: counts.COMPLETED },
            { value: 'REJECTED', label: 'Not cleared', count: counts.REJECTED },
          ]}
        />
      </View>

      <FlatList
        data={visible}
        keyExtractor={(i) => i.id}
        renderItem={({ item }) => <InspectionListRow row={item} />}
        initialNumToRender={12}
        contentContainerStyle={visible.length === 0 ? styles.emptyWrap : undefined}
        ListEmptyComponent={
          <EmptyState
            icon="clipboard-outline"
            title={
              filter === 'REQUESTED' ? 'Queue is clear' : 'Nothing here'
            }
            description={
              filter === 'REQUESTED'
                ? 'No animals are waiting for an inspection right now.'
                : 'Try another tab or a different search.'
            }
          />
        }
        ListFooterComponent={
          visible.length > 0 ? (
            <Text variant="caption" color="muted" align="center" style={styles.footer}>
              {visible.length} inspections
            </Text>
          ) : null
        }
      />
      </>
      )}
    </View>
  );

  function InspectionListRow({ row }: { row: LivestockRow }) {
    const state = stateOf(row);

    const tone =
      state === 'REJECTED'
        ? 'danger'
        : state === 'COMPLETED'
          ? 'success'
          : state === 'SCHEDULED'
            ? 'info'
            : 'warning';

    const icon =
      state === 'REJECTED'
        ? 'close-circle'
        : state === 'COMPLETED'
          ? 'shield-checkmark'
          : state === 'SCHEDULED'
            ? 'calendar'
            : 'hourglass';

    return (
      <RecordRow
        title={row.code}
        subtitle={`${row.breedName ?? row.speciesKey} · ${row.ownerName ?? 'Unknown owner'}`}
        meta={`${row.wardName ?? ''} · registered ${new Date(
          row.registeredAt,
        ).toLocaleDateString('en-KE')}`}
        icon={icon}
        tone={tone}
        onPress={() => router.push(`/animal/${row.code}`)}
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
