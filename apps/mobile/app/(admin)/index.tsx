/**
 * Administrator dashboard.
 *
 * County-wide figures, the user breakdown by role, and the queues waiting on an
 * officer. Charts belong on the web console; on a phone the useful thing is the
 * numbers and a way into each queue.
 */

import { useCountyAnimals } from '@/features/livestock/useLivestock';
import { adminFigures } from '@/features/livestock/dashboardStats';
import { roleCountsOf, useCountyUsers } from '@/features/users/useUsers';
import { RoleHeader } from '@/components/dashboard/RoleHeader';
import { useUnreadCount } from '@/features/notifications/useNotifications';
import { SectionHeader } from '@/components/dashboard/Section';
import { RecentActivity } from '@/components/dashboard/RecentActivity';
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

export default function AdminDashboard() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const profile = useProfile();
  const { t } = useTranslation();
  const { data: unreadCount = 0 } = useUnreadCount();

  const { data: county = [] } = useCountyAnimals();
  const { data: users = [] } = useCountyUsers();
  const stats = useMemo(() => adminFigures(county, roleCountsOf(users)), [county, users]);

  const roleBreakdown = [
    { label: 'Farmers', value: stats.farmers, icon: 'leaf', color: theme.colors.actionPrimary },
    { label: 'Traders', value: stats.traders, icon: 'briefcase', color: theme.colors.accentText },
    { label: 'Vet officers', value: stats.vetOfficers, icon: 'medkit', color: theme.colors.info },
    { label: 'Processors', value: stats.processors, icon: 'business', color: theme.colors.processing },
  ] as const;

  const maxRole = Math.max(...roleBreakdown.map((r) => r.value), 1);

  return (
    <View style={styles.root}>
      <RoleHeader
        name={profile?.fullName ?? ''}
        roleLabel={t('role.admin.title')}
        subtitle="Tana River County"
        accent={RoleAccent.DEEP}
        unreadCount={unreadCount}
        onPressNotifications={() => router.push('/notifications')}
        onPressProfile={() => router.push('/(admin)/more')}
      />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.stats}>
          <StatCard
            label="Total livestock"
            value={stats.totalLivestock}
            icon="albums"
            tone="primary"
            onPress={() => router.push('/(admin)/livestock')}
          />
          <StatCard
            label="Verified"
            value={stats.verifiedLivestock}
            icon="shield-checkmark"
            tone="success"
            hint={`${Math.round((stats.verifiedLivestock / Math.max(stats.totalLivestock, 1)) * 100)}% of the herd`}
          />
          <StatCard
            label="On the market"
            value={stats.forSale}
            icon="storefront"
            tone="info"
          />
          <StatCard
            label="Transactions"
            value={stats.completedTransactions}
            icon="cash"
            tone="default"
          />
          <StatCard
            label="Meat batches"
            value={stats.meatBatches}
            icon="cube"
            tone="earth"
          />
          <StatCard
            label="Flagged"
            value={stats.flagged}
            icon="flag"
            tone="danger"
            onPress={() => router.push('/(admin)/livestock')}
          />
        </View>

        <View style={styles.section}>
          <RecentActivity
            emptyHint="Registrations, inspections and trades across the county will appear here."
            onSeeAll={() => router.push('/(admin)/activity')}
          />
          <Text variant="caption" color="muted" style={styles.auditNote}>
            The audit log is insert-only. Update and delete are revoked at the database level,
            so nobody — including an administrator — can rewrite it.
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
    section: { marginTop: theme.spacing.xl },
    breakdown: {
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
      gap: theme.spacing.sm,
    },
    barRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
    barIcon: { width: 20, alignItems: 'center' },
    barLabel: { width: 78 },
    barTrack: {
      flex: 1,
      height: 6,
      borderRadius: 3,
      backgroundColor: theme.colors.background,
      overflow: 'hidden',
    },
    barFill: { height: '100%', borderRadius: 3 },
    barValue: { width: 26, textAlign: 'right' },
    auditNote: { marginTop: theme.spacing.sm },
  });
