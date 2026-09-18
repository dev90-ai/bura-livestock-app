/**
 * Farmer home.
 *
 * Restructured from a grid of six equal cards into a hierarchy: the herd
 * first, then whatever is actually waiting on this farmer, then the two acts
 * they start from, then the detail.
 *
 * The old layout gave "Sold: 0" the same weight as "3 offers waiting on you",
 * which is how a farmer misses a sale. Anything outstanding is now a row with
 * a number and a way in, and the block is absent when there is nothing to do.
 */

import { AttentionList } from '@/components/dashboard/AttentionList';
import { DashboardHero } from '@/components/dashboard/DashboardHero';
import { QuickActions } from '@/components/dashboard/Section';
import { AnimalRow } from '@/components/livestock/AnimalRow';
import { SectionHeader } from '@/components/dashboard/Section';
import { RoleHeader } from '@/components/dashboard/RoleHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { StatCard } from '@/components/ui/StatCard';
import { Text } from '@/components/ui/Text';
import { farmerFigures } from '@/features/livestock/dashboardStats';
import { useMyAnimals } from '@/features/livestock/useLivestock';
import { useUnreadCount } from '@/features/notifications/useNotifications';
import { useRealtimeStatus } from '@/features/realtime/useRealtimeStatus';
import { useMyTransactions, useOffersToAnswer } from '@/features/trading/useTrading';
import { useProfile } from '@/stores/session';
import { useThemedStyles } from '@/theme/ThemeProvider';
import { RoleAccent, type Theme } from '@bura/core';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

export default function FarmerHome() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const profile = useProfile();
  const { t } = useTranslation();

  const { data: unreadCount = 0 } = useUnreadCount();
  const live = useRealtimeStatus() === 'live';

  const herd = useMyAnimals();
  const { data: offers = [] } = useOffersToAnswer();
  const { data: sales = [] } = useMyTransactions();

  const rows = herd.data ?? [];
  const stats = useMemo(
    () => farmerFigures(rows, { offers, transactions: sales, viewerId: profile?.id ?? null }),
    [rows, offers, sales, profile?.id],
  );

  // Sales this farmer still has to act on: say you were paid, then hand over.
  const awaitingMe = useMemo(
    () =>
      sales.filter(
        (s) =>
          s.sellerId === profile?.id &&
          (s.status === 'OFFER_ACCEPTED' || s.status === 'PAYMENT_CONFIRMED'),
      ).length,
    [sales, profile?.id],
  );

  return (
    <View style={styles.root}>
      <RoleHeader
        name={profile?.fullName ?? ''}
        roleLabel={t('role.farmer.title')}
        subtitle={`${profile?.locationPath?.ward ?? ''} ward`}
        accent={RoleAccent.PRIMARY}
        unreadCount={unreadCount}
        onPressNotifications={() => router.push('/notifications')}
        onPressProfile={() => router.push('/(farmer)/profile')}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={herd.isRefetching} onRefresh={() => void herd.refetch()} />
        }
      >
        <DashboardHero
          accent={RoleAccent.PRIMARY}
          icon="albums"
          headline={stats.total}
          headlineLabel={stats.total === 1 ? 'animal in your herd' : 'animals in your herd'}
          caption={
            stats.total === 0
              ? 'Register your first animal to begin.'
              : `${stats.verified} verified · ${stats.pendingVetChecks} awaiting a vet`
          }
          live={live}
          onPress={() => router.push('/(farmer)/livestock')}
          metrics={[
            { label: 'For sale', value: stats.forSale, onPress: () => router.push('/(farmer)/marketplace') },
            { label: 'Sold', value: stats.sold },
            { label: 'Offers', value: stats.pendingOffers, onPress: () => router.push('/(farmer)/sales') },
          ]}
        />

        <AttentionList
          items={[
            {
              key: 'offers',
              label: 'Offers waiting on your reply',
              count: stats.pendingOffers,
              icon: 'chatbubble-ellipses',
              tone: 'info',
              onPress: () => router.push('/(farmer)/sales'),
            },
            {
              key: 'sales',
              label: 'Sales waiting on you to finish',
              count: awaitingMe,
              icon: 'cash-outline',
              tone: 'success',
              onPress: () => router.push('/(farmer)/sales'),
            },
            {
              key: 'vet',
              label: 'Animals awaiting a veterinary check',
              count: stats.pendingVetChecks,
              icon: 'hourglass',
              tone: 'warning',
              onPress: () => router.push('/(farmer)/livestock'),
            },
            {
              key: 'flagged',
              label: 'Animals flagged by a veterinary officer',
              count: stats.flagged,
              icon: 'alert-circle',
              tone: 'danger',
              onPress: () => router.push('/(farmer)/livestock'),
            },
          ]}
        />

        <View style={styles.actions}>
          <QuickActions
            accent={RoleAccent.PRIMARY}
            actions={[
              {
                key: 'register',
                label: 'Register animal',
                icon: 'add-circle',
                primary: true,
                onPress: () => router.push('/register'),
              },
              {
                key: 'scan',
                label: 'Scan QR',
                icon: 'qr-code',
                onPress: () => router.push('/scan'),
              },
            ]}
          />
        </View>

        {stats.earningsThisMonth > 0 && (
          <View style={styles.earnings}>
            <View>
              <Text variant="caption" color="secondary">
                Earned this month
              </Text>
              <Text variant="numericLarge" color="success" tabular>
                KSh {stats.earningsThisMonth.toLocaleString()}
              </Text>
            </View>
            <Text variant="caption" color="muted">
              {stats.sold} sold
            </Text>
          </View>
        )}

        <View style={styles.section}>
          <Text variant="label" color="muted" style={styles.sectionTitle}>
            Your herd
          </Text>
          <View style={styles.stats}>
            <StatCard
              label="Verified"
              value={stats.verified}
              icon="shield-checkmark"
              tone="success"
              hint={`${stats.pendingVetChecks} not yet verified`}
            />
            <StatCard
              label="On the market"
              value={stats.forSale}
              icon="pricetag"
              tone="info"
              onPress={() => router.push('/(farmer)/marketplace')}
            />
          </View>
        </View>

        {/*
          * The herd itself, not a feed about it.
          *
          * This was a recent-activity list, which on a farmer's own home screen
          * mostly told them things they had just done — and, because a listed
          * animal's trail is readable by anyone who might buy it, sometimes told
          * them about other people's animals entirely. What a farmer opens the
          * app for is their own livestock.
          */}
        <View style={styles.section}>
          <SectionHeader
            title="My livestock"
            actionLabel={rows.length > 0 ? 'See all' : undefined}
            onAction={rows.length > 0 ? () => router.push('/(farmer)/livestock') : undefined}
          />
          {rows.length === 0 ? (
            <EmptyState
              icon="albums-outline"
              title="No animals yet"
              description="Register your first animal and it appears here. A veterinary officer clears it, and then you can list it for sale."
              actionLabel="Register an animal"
              onAction={() => router.push('/register')}
            />
          ) : (
            rows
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
    content: {
      padding: theme.screenPadding,
      paddingBottom: theme.spacing.xxxl,
    },
    stats: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
    },
    actions: { marginTop: theme.spacing.xl },
    earnings: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      marginTop: theme.spacing.lg,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.successTint,
    },
    section: { marginTop: theme.spacing.xl },
    sectionTitle: { marginBottom: theme.spacing.sm },
  });
