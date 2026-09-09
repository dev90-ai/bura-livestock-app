/**
 * Processor — receive an animal.
 *
 * Arrival begins with a scan, because the whole point is confirming that the
 * animal standing at the gate is the one the record describes. The checklist
 * below states what the scan verifies before the animal is accepted.
 */

import { PROCESSING, ProcessingStage } from '@/api/mock/records';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ListKit';
import { RecordRow } from '@/components/ui/RecordRow';
import { Text } from '@/components/ui/Text';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import type { Theme } from '@bura/core';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

export default function ProcessorReceive() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();

  const expected = useMemo(
    () => PROCESSING.filter((p) => p.stage === ProcessingStage.AWAITING),
    [],
  );

  const CHECKS = [
    { icon: 'shield-checkmark' as const, label: 'Tag signature is genuine' },
    { icon: 'medkit' as const, label: 'Veterinary clearance is current' },
    { icon: 'cash' as const, label: 'Purchase is complete and paid' },
    { icon: 'flag' as const, label: 'Animal is not flagged or stolen' },
  ];

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Receive"
        subtitle={`${expected.length} animals in transit to you`}
      />

      <FlatList
        data={expected}
        keyExtractor={(p) => p.id}
        ListHeaderComponent={
          <View style={styles.head}>
            <View style={styles.scanCard}>
              <View style={styles.scanIcon}>
                <Ionicons name="qr-code" size={26} color={theme.colors.processing} />
              </View>
              <Text variant="h3" align="center">
                Scan the ear tag
              </Text>
              <Text variant="caption" color="secondary" align="center" style={styles.scanBody}>
                Confirm the animal at your gate is the one the record describes before you
                accept it.
              </Text>
              <Button
                label="Scan animal"
                icon="qr-code"
                variant="processing"
                onPress={() => router.push('/scan')}
              />
            </View>

            <View style={styles.checks}>
              {CHECKS.map((c) => (
                <View key={c.label} style={styles.checkRow}>
                  <Ionicons name={c.icon} size={14} color={theme.colors.success} />
                  <Text variant="caption" color="secondary" style={styles.checkText}>
                    {c.label}
                  </Text>
                </View>
              ))}
            </View>

            {expected.length > 0 && (
              <Text variant="h3" style={styles.sectionTitle}>
                Expected today
              </Text>
            )}
          </View>
        }
        renderItem={({ item }) => (
          <RecordRow
            title={item.animal.code}
            subtitle={`${item.animal.breedName ?? ''} · ${item.animal.wardName ?? ''}`}
            meta={`${item.liveWeightKg} kg at last weighing`}
            icon="navigate"
            tone="info"
            onPress={() => router.push(`/animal/${item.animal.code}`)}
          />
        )}
        ListEmptyComponent={
          <EmptyState
            icon="enter-outline"
            title="Nothing in transit"
            description="Animals you have bought appear here once they are on their way to your facility."
          />
        }
      />
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.colors.background },
    head: { padding: theme.screenPadding, paddingBottom: theme.spacing.sm },
    scanCard: {
      alignItems: 'center',
      gap: theme.spacing.sm,
      padding: theme.spacing.xl,
      borderRadius: theme.radius.xl,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    scanIcon: {
      width: 56,
      height: 56,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.processingTint,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: theme.spacing.xs,
    },
    scanBody: { marginBottom: theme.spacing.md },
    checks: {
      marginTop: theme.spacing.lg,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.successTint,
      gap: theme.spacing.xs + 2,
    },
    checkRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
    checkText: { flex: 1 },
    sectionTitle: { marginTop: theme.spacing.xl, marginBottom: theme.spacing.xs },
  });
