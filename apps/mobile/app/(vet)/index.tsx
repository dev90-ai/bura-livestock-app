/**
 * Veterinary officer home.
 *
 * The queue first — how many animals are waiting on this officer — because
 * that is the number that decides their day. Health alerts get a danger tone
 * even at zero, so the row is always in the same place when it matters.
 */

import { useCountyAnimals } from '@/features/livestock/useLivestock';
import { vetFigures } from '@/features/livestock/dashboardStats';
import { RoleHeader } from '@/components/dashboard/RoleHeader';
import { useUnreadCount } from '@/features/notifications/useNotifications';
import { ActivityFeed, QuickActions, SectionHeader } from '@/components/dashboard/Section';
import { StatCard } from '@/components/ui/StatCard';
import { Text } from '@/components/ui/Text';
import { useProfile } from '@/stores/session';
import { useThemedStyles } from '@/theme/ThemeProvider';
import { RoleAccent, type Theme } from '@bura/core';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

export default function VetHome() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const profile = useProfile();
  const { t } = useTranslation();
  const { data: unreadCount = 0 } = useUnreadCount();

  const { data: county = [] } = useCountyAnimals();
  const stats = useMemo(() => vetFigures(county), [county]);

  return (
    <View style={styles.root}>
      <RoleHeader
        name={profile?.fullName ?? ''}
        roleLabel={t('role.vet.title')}
        subtitle={`${stats.pendingInspections} inspections pending`}
        accent={RoleAccent.INFO}
        unreadCount={unreadCount}
        onPressNotifications={() => router.push('/notifications')}
        onPressProfile={() => router.push('/(vet)/profile')}
      />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.stats}>
          <StatCard
            label="Pending inspections"
            value={stats.pendingInspections}
            icon="hourglass"
            tone="warning"
            onPress={() => router.push('/(vet)/inspections')}
          />
          <StatCard
            label="Inspected today"
            value={stats.inspectedToday}
            icon="checkmark-done"
            tone="success"
          />
          <StatCard
            label="Verified animals"
            value={stats.verifiedAnimals}
            icon="shield-checkmark"
            tone="info"
            onPress={() => router.push('/(vet)/animals')}
          />
          <StatCard
            label="Health alerts"
            value={stats.healthAlerts}
            icon="warning"
            tone="danger"
            onPress={() => router.push('/(vet)/animals')}
          />
          <StatCard
            label="Vaccinations"
            value={stats.vaccinationsThisMonth}
            icon="medkit"
            tone="primary"
            hint="This month"
          />
        </View>

        <View style={styles.actions}>
          <QuickActions
            accent={RoleAccent.INFO}
            actions={[
              {
                key: 'scan',
                label: 'Scan animal',
                icon: 'qr-code',
                primary: true,
                onPress: () => router.push('/(vet)/scan'),
              },
              {
                key: 'queue',
                label: 'Inspection queue',
                icon: 'clipboard',
                onPress: () => router.push('/(vet)/inspections'),
              },
            ]}
          />
        </View>

        <View style={styles.section}>
          <SectionHeader
            title="Recent activity"
            actionLabel="See all"
            onAction={() => router.push('/(vet)/inspections')}
          />
          <ActivityFeed
            items={[
              {
                id: '1',
                icon: 'shield-checkmark',
                title: 'COW-000124 cleared and verified',
                meta: 'Ahmed Hassan · Bura ward · 40 minutes ago',
                tone: 'success',
              },
              {
                id: '2',
                icon: 'medkit',
                title: 'FMD vaccination recorded for 12 animals',
                meta: 'Chewele ward · 2 hours ago',
                tone: 'info',
              },
              {
                id: '3',
                icon: 'warning',
                title: 'GOT-004417 not cleared — under observation',
                meta: 'Suspected lumpy skin disease · yesterday',
                tone: 'danger',
              },
              {
                id: '4',
                icon: 'calendar',
                title: 'Follow-up inspection due',
                meta: 'SHP-000982 · tomorrow',
                tone: 'warning',
              },
            ]}
          />
        </View>

        <View style={styles.note}>
          <Text variant="caption" color="secondary">
            You can verify health, issue movement permits and raise outbreak alerts. Managing
            user accounts and system settings is reserved to the county administrator, and that
            limit is enforced by the database rather than by this app.
          </Text>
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
    note: {
      marginTop: theme.spacing.xl,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.surfaceSelected,
    },
  });
