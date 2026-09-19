/**
 * Processor home.
 *
 * The floor first: how many carcasses are in the building and what each of
 * them is waiting for. Every figure here used to be a constant — twenty-seven
 * meat batches on an account that had never processed anything — and now comes
 * from the facility's own records.
 *
 * Where the next move belongs to a veterinary officer the screen says so.
 * Silence there was read as the app being broken rather than as the abattoir
 * waiting on an inspector.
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
import { processorFigures } from '@/features/livestock/dashboardStats';
import { useMyAnimals } from '@/features/livestock/useLivestock';
import { useUnreadCount } from '@/features/notifications/useNotifications';
import { useMeatBatches, useProcessingRecords } from '@/features/processing/useProcessing';
import { useRealtimeStatus } from '@/features/realtime/useRealtimeStatus';
import { useProfile } from '@/stores/session';
import { useThemedStyles } from '@/theme/ThemeProvider';
import { RoleAccent, type Theme } from '@bura/core';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

export default function ProcessorHome() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const profile = useProfile();
  const { t } = useTranslation();

  const { data: unreadCount = 0 } = useUnreadCount();
  const live = useRealtimeStatus() === 'live';

  const records = useProcessingRecords();
  const { data: batches = [] } = useMeatBatches();
  const { data: mine = [] } = useMyAnimals();

  const floor = records.data ?? [];
  const stats = useMemo(
    () => processorFigures(mine, { processing: floor, batches }),
    [mine, floor, batches],
  );

  const readyToSlaughter = floor.filter((r) => r.status === 'ANTE_MORTEM_PASSED').length;
  const readyToBatch = floor.filter((r) => r.status === 'POST_MORTEM_PASSED').length;
  const withVet = floor.filter(
    (r) => r.status === 'RECEIVED' || r.status === 'SLAUGHTERED',
  ).length;
  const toDispatch = batches.filter((b) => b.dispatchedAt === null).length;

  // Bought but not yet booked in. Anything the facility owns without a record.
  const expected = useMemo(() => {
    const bookedIn = new Set(floor.map((r) => r.animalId));
    return mine.filter((a) => !bookedIn.has(a.id) && a.status !== 'FLAGGED').length;
  }, [mine, floor]);

  return (
    <View style={styles.root}>
      <RoleHeader
        name={profile?.fullName ?? ''}
        roleLabel={t('role.processor.title')}
        subtitle={`${stats.awaitingProcessing} on the floor`}
        accent={RoleAccent.DEEP}
        unreadCount={unreadCount}
        onPressNotifications={() => router.push('/notifications')}
        onPressProfile={() => router.push('/(processor)/profile')}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={records.isRefetching}
            onRefresh={() => void records.refetch()}
          />
        }
      >
        <DashboardHero
          accent={RoleAccent.DEEP}
          icon="business"
          headline={stats.awaitingProcessing}
          headlineLabel={
            stats.awaitingProcessing === 1 ? 'carcass on the floor' : 'carcasses on the floor'
          }
          caption={
            stats.awaitingProcessing === 0
              ? 'Nothing in the building. Buy livestock, then book it in.'
              : `${withVet} with the vet · ${readyToSlaughter + readyToBatch} ready for you`
          }
          live={live}
          onPress={() => router.push('/(processor)/processing')}
          metrics={[
            { label: 'Received today', value: stats.receivedToday },
            {
              label: 'Batches',
              value: stats.meatBatches,
              onPress: () => router.push('/batches'),
            },
            { label: 'Slaughtered today', value: stats.processedToday },
          ]}
        />

        <AttentionList
          items={[
            {
              key: 'expected',
              label: 'Bought and waiting to be booked in',
              count: expected,
              icon: 'enter-outline',
              tone: 'info',
              onPress: () => router.push('/(processor)/receive'),
            },
            {
              key: 'slaughter',
              label: 'Passed ante mortem — ready for slaughter',
              count: readyToSlaughter,
              icon: 'cut-outline',
              tone: 'success',
              onPress: () => router.push('/(processor)/processing'),
            },
            {
              key: 'batch',
              label: 'Passed post mortem — ready for batching',
              count: readyToBatch,
              icon: 'cube-outline',
              tone: 'success',
              onPress: () => router.push('/(processor)/processing'),
            },
            {
              key: 'dispatch',
              label: 'Batches in store awaiting dispatch',
              count: toDispatch,
              icon: 'send-outline',
              tone: 'info',
              onPress: () => router.push('/batches'),
            },
            {
              key: 'vet',
              label: 'Waiting on a veterinary inspection',
              count: withVet,
              icon: 'medkit-outline',
              tone: 'warning',
              onPress: () => router.push('/(processor)/processing'),
            },
          ]}
        />

        <View style={styles.actions}>
          <QuickActions
            accent={RoleAccent.DEEP}
            actions={[
              {
                key: 'receive',
                label: 'Book in stock',
                icon: 'enter-outline',
                primary: true,
                onPress: () => router.push('/(processor)/receive'),
              },
              {
                key: 'market',
                label: 'Buy livestock',
                icon: 'storefront',
                onPress: () => router.push('/(processor)/market'),
              },
            ]}
          />
        </View>

        <View style={styles.section}>
          <Text variant="label" color="muted" style={styles.sectionTitle}>
            This facility
          </Text>
          <View style={styles.stats}>
            <StatCard
              label="Animals handled"
              value={floor.length}
              icon="albums"
              tone="default"
              onPress={() => router.push('/(processor)/processing')}
            />
            <StatCard
              label="Batches created"
              value={stats.meatBatches}
              icon="cube"
              tone="earth"
              onPress={() => router.push('/batches')}
            />
          </View>
        </View>

        {/*
          * The stock itself. A processor's animals are the ones they own —
          * waiting at the gate or already on the floor — so this is the herd
          * rather than a log of what has been done to it.
          */}
        <View style={styles.section}>
          <SectionHeader
            title="My animals"
            actionLabel={mine.length > 0 ? 'See all' : undefined}
            onAction={mine.length > 0 ? () => router.push('/(processor)/processing') : undefined}
          />
          {mine.length === 0 ? (
            <EmptyState
              icon="albums-outline"
              title="No animals yet"
              description="Buy livestock on the marketplace. Once the seller hands an animal over it appears here, ready to book in."
              actionLabel="Browse the marketplace"
              onAction={() => router.push('/(processor)/market')}
            />
          ) : (
            mine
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
