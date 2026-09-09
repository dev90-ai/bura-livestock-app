/**
 * Veterinary officer — inspection queue.
 *
 * Requested first, because that is the backlog. An animal cannot be listed for
 * sale or slaughtered until an officer clears it, so this queue is the gate
 * the whole chain waits on.
 */

import { INSPECTIONS, InspectionState, type InspectionRow } from '@/api/mock/records';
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

export default function VetInspections() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('REQUESTED');

  const counts = useMemo(
    () => ({
      REQUESTED: INSPECTIONS.filter((i) => i.state === InspectionState.REQUESTED).length,
      SCHEDULED: INSPECTIONS.filter((i) => i.state === InspectionState.SCHEDULED).length,
      COMPLETED: INSPECTIONS.filter((i) => i.state === InspectionState.COMPLETED).length,
      REJECTED: INSPECTIONS.filter((i) => i.state === InspectionState.REJECTED).length,
    }),
    [],
  );

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return INSPECTIONS.filter((i) => {
      if (i.state !== filter) return false;
      if (needle === '') return true;
      const hay = [i.animal.code, i.animal.breedName, i.farmerName, i.animal.wardName]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(needle);
    });
  }, [query, filter]);

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Inspections"
        subtitle={`${counts.REQUESTED} waiting on you`}
      />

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
    </View>
  );

  function InspectionListRow({ row }: { row: InspectionRow }) {
    const tone =
      row.state === InspectionState.REJECTED
        ? 'danger'
        : row.state === InspectionState.COMPLETED
          ? 'success'
          : row.state === InspectionState.SCHEDULED
            ? 'info'
            : 'warning';

    const icon =
      row.state === InspectionState.REJECTED
        ? 'close-circle'
        : row.state === InspectionState.COMPLETED
          ? 'shield-checkmark'
          : row.state === InspectionState.SCHEDULED
            ? 'calendar'
            : 'hourglass';

    return (
      <RecordRow
        title={row.animal.code}
        subtitle={`${row.animal.breedName ?? ''} · ${row.farmerName}`}
        meta={row.note ?? `${row.animal.wardName ?? ''} · ${row.whenLabel}`}
        icon={icon}
        tone={tone}
        onPress={() => router.push(`/animal/${row.animal.code}`)}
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
