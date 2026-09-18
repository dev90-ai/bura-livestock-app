/**
 * Trader home.
 *
 * A trader's day starts with two questions: what came on the market, and where
 * are my offers. The hero answers the first, the attention list the second.
 *
 * The "your account is being verified, offers are capped" banner has gone. It
 * was never true — nothing capped anything — and it is now wrong in principle
 * too: the county asked for no approval gate, so a trader can bid from the
 * moment they register.
 */

import { AttentionList } from '@/components/dashboard/AttentionList';
import { DashboardHero } from '@/components/dashboard/DashboardHero';
import { QuickActions, SectionHeader } from '@/components/dashboard/Section';
import { RoleHeader } from '@/components/dashboard/RoleHeader';
import { AnimalRow } from '@/components/livestock/AnimalRow';
import { EmptyState } from '@/components/ui/EmptyState';
import { Text } from '@/components/ui/Text';
import { traderFigures } from '@/features/livestock/dashboardStats';
import { useMarketplace, useMyAnimals } from '@/features/livestock/useLivestock';
import { useUnreadCount } from '@/features/notifications/useNotifications';
import { useRealtimeStatus } from '@/features/realtime/useRealtimeStatus';
import { useMyOffers, useMyTransactions, useOffersToAnswer } from '@/features/trading/useTrading';
import { useProfile } from '@/stores/session';
import { useThemedStyles } from '@/theme/ThemeProvider';
import { RoleAccent, type Theme } from '@bura/core';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

export default function TraderHome() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const profile = useProfile();
  const { t } = useTranslation();

  const { data: unreadCount = 0 } = useUnreadCount();
  const live = useRealtimeStatus() === 'live';

  const market = useMarketplace();
  const { data: mine = [] } = useMyAnimals();
  const { data: myOffers = [] } = useMyOffers();
  const { data: toAnswer = [] } = useOffersToAnswer();
  const { data: sales = [] } = useMyTransactions();

  const listed = market.data ?? [];

  const stats = useMemo(
    () =>
      traderFigures(listed, mine, {
        offers: myOffers,
        transactions: sales,
        viewerId: profile?.id ?? null,
      }),
    [listed, mine, myOffers, sales, profile?.id],
  );

  // The dependency array used to be empty here, so the newest listings never
  // changed after the first render however fresh the data behind them was.
  const newest = useMemo(() => listed.slice(0, 5), [listed]);

  const awaitingMe = useMemo(
    () => sales.filter((s) => s.buyerId === profile?.id && s.status !== 'COMPLETED').length,
    [sales, profile?.id],
  );

  return (
    <View style={styles.root}>
      <RoleHeader
        name={profile?.fullName ?? ''}
        roleLabel={t('role.trader.title')}
        subtitle={`${stats.availableAnimals} animals available now`}
        accent={RoleAccent.ACCENT}
        unreadCount={unreadCount}
        onPressNotifications={() => router.push('/notifications')}
        onPressProfile={() => router.push('/(trader)/profile')}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={market.isRefetching}
            onRefresh={() => void market.refetch()}
          />
        }
      >
        <DashboardHero
          accent={RoleAccent.ACCENT}
          icon="storefront"
          headline={stats.availableAnimals}
          headlineLabel={
            stats.availableAnimals === 1 ? 'animal on the market' : 'animals on the market'
          }
          caption={
            stats.availableAnimals === 0
              ? 'Nothing is listed in the county yet.'
              : 'Every one has been verified by a veterinary officer.'
          }
          live={live}
          onPress={() => router.push('/(trader)/market')}
          metrics={[
            {
              label: 'My offers',
              value: stats.activeOffers,
              onPress: () => router.push('/(trader)/purchases'),
            },
            {
              label: 'Bought',
              value: stats.purchased,
              onPress: () => router.push('/(trader)/purchases'),
            },
            {
              label: 'Spent this month',
              value: `KSh ${stats.spendThisMonth.toLocaleString()}`,
            },
          ]}
        />

        <AttentionList
          items={[
            {
              key: 'counters',
              label: 'Counter-offers waiting on your reply',
              count: toAnswer.length,
              icon: 'swap-horizontal',
              tone: 'info',
              onPress: () => router.push('/(trader)/purchases'),
            },
            {
              key: 'sales',
              label: 'Purchases still to collect and pay for',
              count: awaitingMe,
              icon: 'cash-outline',
              tone: 'success',
              onPress: () => router.push('/(trader)/purchases'),
            },
          ]}
        />

        <View style={styles.actions}>
          <QuickActions
            accent={RoleAccent.ACCENT}
            actions={[
              {
                key: 'market',
                label: 'Browse market',
                icon: 'storefront',
                primary: true,
                onPress: () => router.push('/(trader)/market'),
              },
              {
                key: 'scan',
                label: 'Scan QR',
                icon: 'qr-code',
                onPress: () => router.push('/(trader)/scan'),
              },
            ]}
          />
        </View>

        <View style={styles.section}>
          <SectionHeader
            title="Newest on the market"
            actionLabel={newest.length > 0 ? 'See all' : undefined}
            onAction={newest.length > 0 ? () => router.push('/(trader)/market') : undefined}
          />
          {newest.length === 0 ? (
            <EmptyState
              icon="storefront-outline"
              title="Nothing listed yet"
              description="When a farmer lists a verified animal it appears here, and you can make an offer on it straight away."
            />
          ) : (
            newest.map((animal) => (
              <AnimalRow
                key={animal.id}
                animal={{ ...animal, price: animal.askingPrice }}
                onPress={() => router.push(`/animal/${animal.code}`)}
              />
            ))
          )}
        </View>

        {stats.spendThisMonth > 0 && (
          <View style={styles.spend}>
            <View>
              <Text variant="caption" color="secondary">
                Spent this month
              </Text>
              <Text variant="numericLarge" color="success" tabular>
                KSh {stats.spendThisMonth.toLocaleString()}
              </Text>
            </View>
            <Text variant="caption" color="muted">
              {stats.acceptedOffers} offers accepted
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.colors.background },
    content: { padding: theme.screenPadding, paddingBottom: theme.spacing.xxxl },
    actions: { marginTop: theme.spacing.xl },
    section: { marginTop: theme.spacing.xl },
    spend: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      marginTop: theme.spacing.lg,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.successTint,
    },
  });
