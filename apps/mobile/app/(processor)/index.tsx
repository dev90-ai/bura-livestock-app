/**
 * Meat processor home.
 *
 * Throughput for the day, then the traceability chain, which is the point of
 * the whole module: every batch resolves back to one source animal.
 */

import { useCountyAnimals } from '@/features/livestock/useLivestock';
import { processorFigures } from '@/features/livestock/dashboardStats';
import { RoleHeader } from '@/components/dashboard/RoleHeader';
import { useUnreadCount } from '@/features/notifications/useNotifications';
import { ActivityFeed, QuickActions, SectionHeader } from '@/components/dashboard/Section';
import { StatCard } from '@/components/ui/StatCard';
import { Text } from '@/components/ui/Text';
import { useProfile } from '@/stores/session';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import { RoleAccent, type Theme } from '@bura/core';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

/** The chain a single batch traces back through. */
const CHAIN = [
  { label: 'MB-000845', caption: 'Meat batch · 210 kg', icon: 'cube' },
  { label: 'COW-000125', caption: 'Boran bull · 320 kg live', icon: 'nutrition' },
  { label: 'Kipande Traders', caption: 'Purchased 02 Sep 2026', icon: 'briefcase' },
  { label: 'Ahmed Hassan', caption: 'Bura ward · registered 14 Mar', icon: 'leaf' },
] as const;

export default function ProcessorHome() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const profile = useProfile();
  const { t } = useTranslation();
  const { data: unreadCount = 0 } = useUnreadCount();

  const { data: county = [] } = useCountyAnimals();
  const stats = useMemo(() => processorFigures(county), [county]);

  return (
    <View style={styles.root}>
      <RoleHeader
        name={profile?.fullName ?? ''}
        roleLabel={t('role.processor.title')}
        subtitle="Bura Modern Abattoir"
        accent={RoleAccent.EARTH}
        unreadCount={unreadCount}
        onPressNotifications={() => router.push('/notifications')}
        onPressProfile={() => router.push('/(processor)/profile')}
      />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.stats}>
          <StatCard
            label="Received today"
            value={stats.receivedToday}
            icon="enter"
            tone="earth"
            onPress={() => router.push('/(processor)/receive')}
          />
          <StatCard
            label="Awaiting processing"
            value={stats.awaitingProcessing}
            icon="hourglass"
            tone="warning"
            onPress={() => router.push('/(processor)/processing')}
          />
          <StatCard
            label="Processed today"
            value={stats.processedToday}
            icon="checkmark-done"
            tone="success"
          />
          <StatCard
            label="Meat batches"
            value={stats.meatBatches}
            icon="cube"
            tone="earth"
            onPress={() => router.push('/(processor)/batches')}
          />
        </View>

        <View style={styles.actions}>
          <QuickActions
            accent={RoleAccent.EARTH}
            actions={[
              {
                key: 'receive',
                label: 'Receive animal',
                icon: 'qr-code',
                primary: true,
                onPress: () => router.push('/(processor)/receive'),
              },
              {
                key: 'batches',
                label: 'Meat batches',
                icon: 'cube',
                onPress: () => router.push('/(processor)/batches'),
              },
            ]}
          />
        </View>

        <View style={styles.section}>
          <SectionHeader title="Traceability" />
          <View style={styles.chain}>
            <Text variant="caption" color="secondary" style={styles.chainIntro}>
              Every batch resolves to exactly one source animal, and back to the farmer who
              raised it.
            </Text>

            {CHAIN.map((step, index) => (
              <View key={step.label} style={styles.chainStep}>
                <View style={styles.chainRail}>
                  <View
                    style={[styles.chainDot, { backgroundColor: theme.colors.processing }]}
                  >
                    <Ionicons
                      name={step.icon as keyof typeof Ionicons.glyphMap}
                      size={12}
                      color={theme.colors.textOnAction}
                    />
                  </View>
                  {index < CHAIN.length - 1 && <View style={styles.chainLine} />}
                </View>
                <View style={styles.chainText}>
                  <Text variant="bodyMedium" tabular>
                    {step.label}
                  </Text>
                  <Text variant="caption" color="secondary">
                    {step.caption}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <SectionHeader
            title="Recent activity"
            actionLabel="See all"
            onAction={() => router.push('/(processor)/processing')}
          />
          <ActivityFeed
            items={[
              {
                id: '1',
                icon: 'enter',
                title: 'COW-000125 received and confirmed',
                meta: '320 kg · ante-mortem passed · 08:14',
                tone: 'earth',
              },
              {
                id: '2',
                icon: 'cube',
                title: 'Batch MB-000845 created',
                meta: '210 kg · 65.6% yield · 09:42',
                tone: 'success',
              },
              {
                id: '3',
                icon: 'send',
                title: 'MB-000842 dispatched',
                meta: 'Malindi butchery · yesterday',
                tone: 'info',
              },
            ]}
          />
        </View>
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.colors.background },
    content: { padding: theme.screenPadding, paddingBottom: theme.spacing.xxxl },
    stats: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
    actions: { marginTop: theme.spacing.lg },
    section: { marginTop: theme.spacing.xl },
    chain: {
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    chainIntro: { marginBottom: theme.spacing.md },
    chainStep: { flexDirection: 'row', gap: theme.spacing.md },
    chainRail: { alignItems: 'center', width: 22 },
    chainDot: {
      width: 22,
      height: 22,
      borderRadius: 11,
      alignItems: 'center',
      justifyContent: 'center',
    },
    chainLine: {
      flex: 1,
      width: 1.5,
      backgroundColor: theme.colors.border,
      marginVertical: 2,
    },
    chainText: { flex: 1, paddingBottom: theme.spacing.md, gap: 1 },
  });
