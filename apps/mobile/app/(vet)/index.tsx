/**
 * Veterinary officer home.
 *
 * The queue decides this officer's day, so it is the headline. It now counts
 * both ends of the chain: animals on farms waiting to be cleared for sale, and
 * carcasses at abattoirs waiting to be cleared for the food chain. The second
 * kind existed nowhere on this screen before, which meant the only way to find
 * out an abattoir was waiting was for somebody to ring.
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
import { vetFigures } from '@/features/livestock/dashboardStats';
import { useCountyAnimals } from '@/features/livestock/useLivestock';
import { useUnreadCount } from '@/features/notifications/useNotifications';
import { useAwaitingInspection } from '@/features/processing/useProcessing';
import { useRealtimeStatus } from '@/features/realtime/useRealtimeStatus';
import { useProfile } from '@/stores/session';
import { useThemedStyles } from '@/theme/ThemeProvider';
import { RoleAccent, VerificationStatus, type Theme } from '@bura/core';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

export default function VetHome() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const profile = useProfile();
  const { t } = useTranslation();

  const { data: unreadCount = 0 } = useUnreadCount();
  const live = useRealtimeStatus() === 'live';

  const register = useCountyAnimals();
  const { data: atFacility = [] } = useAwaitingInspection();

  const county = register.data ?? [];
  const stats = useMemo(
    () => vetFigures(county, { processing: atFacility }),
    [county, atFacility],
  );

  const onFarm = useMemo(
    () =>
      county.filter(
        (a) =>
          a.verificationStatus === VerificationStatus.UNVERIFIED ||
          a.verificationStatus === VerificationStatus.PENDING,
      ).length,
    [county],
  );

  /** Unverified first, then flagged, then the rest as registered. */
  const needsMeFirst = useMemo(() => {
    const rank = (a: (typeof county)[number]): number => {
      if (
        a.verificationStatus === VerificationStatus.UNVERIFIED ||
        a.verificationStatus === VerificationStatus.PENDING
      ) {
        return 0;
      }
      if (a.status === 'FLAGGED') return 1;
      return 2;
    };
    return [...county].sort((a, b) => rank(a) - rank(b));
  }, [county]);

  const anteMortem = atFacility.filter((r) => r.status === 'RECEIVED').length;
  const postMortem = atFacility.filter((r) => r.status === 'SLAUGHTERED').length;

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
          accent={RoleAccent.INFO}
          icon="clipboard"
          headline={stats.pendingInspections}
          headlineLabel={
            stats.pendingInspections === 1 ? 'inspection waiting on you' : 'inspections waiting on you'
          }
          caption={
            stats.pendingInspections === 0
              ? 'The queue is clear.'
              : `${onFarm} on farms · ${anteMortem + postMortem} at abattoirs`
          }
          live={live}
          onPress={() => router.push('/(vet)/inspections')}
          metrics={[
            { label: 'Verified in county', value: stats.verifiedAnimals },
            { label: 'Cleared today', value: stats.inspectedToday },
            { label: 'Flagged', value: stats.healthAlerts },
          ]}
        />

        <AttentionList
          items={[
            {
              key: 'farm',
              label: 'Animals on farms awaiting verification',
              count: onFarm,
              icon: 'hourglass',
              tone: 'warning',
              onPress: () => router.push('/(vet)/inspections'),
            },
            {
              key: 'ante',
              label: 'Ante-mortem inspections due at abattoirs',
              count: anteMortem,
              icon: 'medkit',
              tone: 'info',
              onPress: () => router.push('/(vet)/inspections'),
            },
            {
              key: 'post',
              label: 'Post-mortem inspections due at abattoirs',
              count: postMortem,
              icon: 'medkit-outline',
              tone: 'info',
              onPress: () => router.push('/(vet)/inspections'),
            },
            {
              key: 'flagged',
              label: 'Animals you have flagged',
              count: stats.healthAlerts,
              icon: 'alert-circle',
              tone: 'danger',
              onPress: () => router.push('/(vet)/animals'),
            },
          ]}
        />

        <View style={styles.actions}>
          <QuickActions
            accent={RoleAccent.INFO}
            actions={[
              {
                key: 'inspections',
                label: 'Inspection queue',
                icon: 'clipboard',
                primary: true,
                onPress: () => router.push('/(vet)/inspections'),
              },
              {
                key: 'scan',
                label: 'Scan QR',
                icon: 'qr-code',
                onPress: () => router.push('/(vet)/scan'),
              },
            ]}
          />
        </View>

        <View style={styles.section}>
          <Text variant="label" color="muted" style={styles.sectionTitle}>
            The county register
          </Text>
          <View style={styles.stats}>
            <StatCard
              label="Animals registered"
              value={county.length}
              icon="albums"
              tone="default"
              onPress={() => router.push('/(vet)/animals')}
            />
            <StatCard
              label="Verified"
              value={stats.verifiedAnimals}
              icon="shield-checkmark"
              tone="success"
            />
          </View>
        </View>

        {/*
          * The register itself, not a feed about it.
          *
          * An officer opens this to find an animal, and a list of things that
          * have already happened is a step away from that. Anything needing a
          * decision is in the attention list above; this is the county.
          *
          * Ordered so the ones waiting on this officer come first — a vet
          * scrolling their own home screen should meet the backlog before the
          * animals somebody else has already cleared.
          */}
        <View style={styles.section}>
          <SectionHeader
            title="Animals in the county"
            actionLabel={county.length > 0 ? 'See all' : undefined}
            onAction={county.length > 0 ? () => router.push('/(vet)/animals') : undefined}
          />
          {county.length === 0 ? (
            <EmptyState
              icon="albums-outline"
              title="No animals registered yet"
              description="Animals appear here as farmers register them, and the ones waiting on your inspection come first."
            />
          ) : (
            needsMeFirst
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
