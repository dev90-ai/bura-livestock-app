/**
 * Administrator home.
 *
 * The county at a glance. An administrator is not doing the work — they are
 * watching whether the chain is moving — so the headline is the register and
 * the attention list is where the chain has stalled: animals nobody has
 * inspected, carcasses nobody has cleared, accounts under suspension.
 */

import { AttentionList } from '@/components/dashboard/AttentionList';
import { DashboardHero } from '@/components/dashboard/DashboardHero';
import { QuickActions } from '@/components/dashboard/Section';
import { SectionHeader } from '@/components/dashboard/Section';
import { AnimalRow } from '@/components/livestock/AnimalRow';
import { EmptyState } from '@/components/ui/EmptyState';
import { RoleHeader } from '@/components/dashboard/RoleHeader';
import { StatCard } from '@/components/ui/StatCard';
import { Text } from '@/components/ui/Text';
import { adminFigures } from '@/features/livestock/dashboardStats';
import { useCountyAnimals } from '@/features/livestock/useLivestock';
import { useUnreadCount } from '@/features/notifications/useNotifications';
import { useAwaitingInspection, useMeatBatches } from '@/features/processing/useProcessing';
import { useRealtimeStatus } from '@/features/realtime/useRealtimeStatus';
import { useMyTransactions } from '@/features/trading/useTrading';
import { roleCountsOf, useCountyUsers } from '@/features/users/useUsers';
import { useProfile } from '@/stores/session';
import { useThemedStyles } from '@/theme/ThemeProvider';
import { AccountStatus, RoleAccent, VerificationStatus, type Theme } from '@bura/core';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

export default function AdminHome() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const profile = useProfile();
  const { t } = useTranslation();

  const { data: unreadCount = 0 } = useUnreadCount();
  const live = useRealtimeStatus() === 'live';

  const register = useCountyAnimals();
  const { data: users = [] } = useCountyUsers();
  const { data: sales = [] } = useMyTransactions();
  const { data: batches = [] } = useMeatBatches();
  const { data: atFacility = [] } = useAwaitingInspection();

  const county = register.data ?? [];
  const stats = useMemo(
    () => adminFigures(county, roleCountsOf(users), { transactions: sales, batches }),
    [county, users, sales, batches],
  );

  const awaitingVet = useMemo(
    () =>
      county.filter(
        (a) =>
          a.verificationStatus === VerificationStatus.UNVERIFIED ||
          a.verificationStatus === VerificationStatus.PENDING,
      ).length,
    [county],
  );

  const suspended = useMemo(
    () => users.filter((u) => u.status !== AccountStatus.ACTIVE).length,
    [users],
  );

  return (
    <View style={styles.root}>
      <RoleHeader
        name={profile?.fullName ?? ''}
        roleLabel={t('role.admin.title')}
        subtitle="Tana River County"
        accent={RoleAccent.EARTH}
        unreadCount={unreadCount}
        onPressNotifications={() => router.push('/notifications')}
        onPressProfile={() => router.push('/(admin)/more')}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={register.isRefetching}
            onRefresh={() => void register.refetch()}
          />
        }
      >
        <DashboardHero
          accent={RoleAccent.EARTH}
          icon="albums"
          headline={stats.totalLivestock}
          headlineLabel={
            stats.totalLivestock === 1 ? 'animal on the register' : 'animals on the register'
          }
          caption={
            stats.totalLivestock === 0
              ? 'The register is empty. Farmers add their own livestock.'
              : `${stats.verifiedLivestock} verified · ${stats.forSale} on the market`
          }
          live={live}
          onPress={() => router.push('/(admin)/livestock')}
          metrics={[
            {
              label: 'Accounts',
              value: stats.totalUsers,
              onPress: () => router.push('/(admin)/users'),
            },
            { label: 'Sales completed', value: stats.completedTransactions },
            { label: 'Meat batches', value: stats.meatBatches },
          ]}
        />

        <AttentionList
          title="Where the chain has stalled"
          items={[
            {
              key: 'vet',
              label: 'Animals awaiting a veterinary check',
              count: awaitingVet,
              icon: 'hourglass',
              tone: 'warning',
              onPress: () => router.push('/(admin)/livestock'),
            },
            {
              key: 'abattoir',
              label: 'Carcasses awaiting inspection at abattoirs',
              count: atFacility.length,
              icon: 'medkit-outline',
              tone: 'warning',
              onPress: () => router.push('/(admin)/livestock'),
            },
            {
              key: 'flagged',
              label: 'Animals flagged and out of the food chain',
              count: stats.flagged,
              icon: 'alert-circle',
              tone: 'danger',
              onPress: () => router.push('/(admin)/livestock'),
            },
            {
              key: 'suspended',
              label: 'Accounts suspended or deactivated',
              count: suspended,
              icon: 'person-remove',
              tone: 'danger',
              onPress: () => router.push('/(admin)/users'),
            },
          ]}
        />

        <View style={styles.actions}>
          <QuickActions
            accent={RoleAccent.EARTH}
            actions={[
              {
                key: 'users',
                label: 'Accounts',
                icon: 'people',
                primary: true,
                onPress: () => router.push('/(admin)/users'),
              },
              {
                key: 'livestock',
                label: 'Register',
                icon: 'albums',
                onPress: () => router.push('/(admin)/livestock'),
              },
            ]}
          />
        </View>

        <View style={styles.section}>
          <Text variant="label" color="muted" style={styles.sectionTitle}>
            Who is on the platform
          </Text>
          <View style={styles.stats}>
            <StatCard label="Farmers" value={stats.farmers} icon="leaf" tone="primary" />
            <StatCard label="Traders" value={stats.traders} icon="storefront" tone="info" />
            <StatCard
              label="Veterinary officers"
              value={stats.vetOfficers}
              icon="medkit"
              tone="success"
            />
            <StatCard label="Processors" value={stats.processors} icon="business" tone="earth" />
          </View>
        </View>

        {/*
          * The register, not a feed about it. An administrator looking for an
          * animal wants the animal; the county-wide event log is still a tab of
          * its own for anyone who wants to read the chain in order.
          */}
        <View style={styles.section}>
          <SectionHeader
            title="Animals on the register"
            actionLabel={county.length > 0 ? 'See all' : undefined}
            onAction={county.length > 0 ? () => router.push('/(admin)/livestock') : undefined}
          />
          {county.length === 0 ? (
            <EmptyState
              icon="albums-outline"
              title="The register is empty"
              description="Farmers add their own livestock. Animals appear here as they are registered."
            />
          ) : (
            county
              .slice(0, 5)
              .map((animal) => (
                <AnimalRow
                  key={animal.id}
                  animal={{ ...animal, price: animal.askingPrice, saleAgreed: animal.saleAgreed }}
                  onPress={() => router.push(`/animal/${animal.code}`)}
                />
              ))
          )}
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
    actions: { marginTop: theme.spacing.xl },
    section: { marginTop: theme.spacing.xl },
    sectionTitle: { marginBottom: theme.spacing.sm },
  });
