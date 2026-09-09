/**
 * Processor — animals moving through the facility.
 *
 * Grouped by stage rather than listed flat, because a processor works a queue:
 * what needs inspecting, what is ready to slaughter, what is done.
 */

import { PROCESSING, ProcessingStage, type ProcessingRow } from '@/api/mock/records';
import { EmptyState } from '@/components/ui/EmptyState';
import { FilterChips, ScreenHeader } from '@/components/ui/ListKit';
import { RecordRow } from '@/components/ui/RecordRow';
import { Text } from '@/components/ui/Text';
import { useThemedStyles } from '@/theme/ThemeProvider';
import type { Theme } from '@bura/core';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

export default function ProcessorProcessing() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const [stage, setStage] = useState<ProcessingStage>(ProcessingStage.INSPECTED);

  const counts = useMemo(
    () => ({
      AWAITING: PROCESSING.filter((p) => p.stage === ProcessingStage.AWAITING).length,
      INSPECTED: PROCESSING.filter((p) => p.stage === ProcessingStage.INSPECTED).length,
      SLAUGHTERED: PROCESSING.filter((p) => p.stage === ProcessingStage.SLAUGHTERED).length,
      COMPLETED: PROCESSING.filter((p) => p.stage === ProcessingStage.COMPLETED).length,
    }),
    [],
  );

  const visible = useMemo(() => PROCESSING.filter((p) => p.stage === stage), [stage]);

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Processing"
        subtitle={`${counts.INSPECTED + counts.SLAUGHTERED} animals in the facility`}
      />

      <View style={styles.controls}>
        <FilterChips
          selected={stage}
          onSelect={setStage}
          options={[
            { value: ProcessingStage.AWAITING, label: 'In transit', count: counts.AWAITING },
            { value: ProcessingStage.INSPECTED, label: 'Ante-mortem', count: counts.INSPECTED },
            {
              value: ProcessingStage.SLAUGHTERED,
              label: 'Slaughtered',
              count: counts.SLAUGHTERED,
            },
            { value: ProcessingStage.COMPLETED, label: 'Completed', count: counts.COMPLETED },
          ]}
        />
      </View>

      <FlatList
        data={visible}
        keyExtractor={(p) => p.id}
        renderItem={({ item }) => <ProcessingListRow row={item} />}
        contentContainerStyle={visible.length === 0 ? styles.emptyWrap : undefined}
        ListEmptyComponent={
          <EmptyState
            icon="construct-outline"
            title="Nothing at this stage"
            description="Animals move through in transit, ante-mortem inspection, slaughter, then completed."
          />
        }
        ListFooterComponent={
          visible.length > 0 ? (
            <Text variant="caption" color="muted" align="center" style={styles.footer}>
              {visible.length} animals at this stage
            </Text>
          ) : null
        }
      />
    </View>
  );

  function ProcessingListRow({ row }: { row: ProcessingRow }) {
    const { icon, tone, label } =
      row.stage === ProcessingStage.AWAITING
        ? { icon: 'navigate' as const, tone: 'info' as const, label: 'In transit' }
        : row.stage === ProcessingStage.INSPECTED
          ? { icon: 'medkit' as const, tone: 'warning' as const, label: 'Awaiting slaughter' }
          : row.stage === ProcessingStage.SLAUGHTERED
            ? { icon: 'cut' as const, tone: 'earth' as const, label: 'Awaiting post-mortem' }
            : { icon: 'cube' as const, tone: 'success' as const, label: 'Batch created' };

    // Dressing percentage is the number a processor benchmarks on.
    const yieldLabel =
      row.carcassWeightKg === null
        ? `${row.liveWeightKg} kg live`
        : `${row.liveWeightKg} kg live · ${row.carcassWeightKg} kg carcass · ${Math.round(
            (row.carcassWeightKg / Math.max(row.liveWeightKg, 1)) * 100,
          )}%`;

    return (
      <RecordRow
        title={row.animal.code}
        subtitle={`${row.animal.breedName ?? ''} · ${label}`}
        meta={yieldLabel}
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
      backgroundColor: theme.colors.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border,
    },
    emptyWrap: { flexGrow: 1 },
    footer: { paddingVertical: theme.spacing.lg },
  });
