/**
 * Farmer home.
 *
 * Stats first, then the two actions a farmer actually starts from — register an
 * animal and scan a tag — then recent activity. Figures are derived from the
 * seeded herd, so the numbers agree with the lists behind them.
 */

import { farmerActivity } from '@/api/mock/db';
import { useMyAnimals } from '@/features/livestock/useLivestock';
import { farmerFigures } from '@/features/livestock/dashboardStats';
import { useDemoOwnerId } from '@/api/mock/identity';
import { ActivityFeed, QuickActions, SectionHeader } from '@/components/dashboard/Section';
import { RoleHeader } from '@/components/dashboard/RoleHeader';
import { useUnreadCount } from '@/features/notifications/useNotifications';
import { StatCard } from '@/components/ui/StatCard';
import { Text } from '@/components/ui/Text';
import { useProfile } from '@/stores/session';
import { useThemedStyles } from '@/theme/ThemeProvider';
import { RoleAccent, type Theme, type Uuid } from '@bura/core';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

export default function FarmerHome() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const profile = useProfile();
  const { t } = useTranslation();
  const { data: unreadCount = 0 } = useUnreadCount();

  const ownerId = useDemoOwnerId();
  const { data: herd = [] } = useMyAnimals();
  const stats = useMemo(() => farmerFigures(herd), [herd]);
  const activity = useMemo(() => farmerActivity(ownerId), [ownerId]);

  return (
    <View style={styles.root}>
      <RoleHeader
        name={profile?.fullName ?? ''}
        roleLabel={t('role.farmer.title')}
        subtitle={`${profile?.locationPath?.ward ?? ''} ward · ${stats.total} animals`}
        accent={RoleAccent.PRIMARY}
        unreadCount={unreadCount}
        onPressNotifications={() => router.push('/notifications')}
        onPressProfile={() => router.push('/(farmer)/profile')}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.stats}>
          <StatCard
            label="My livestock"
            value={stats.total}
            icon="albums"
            tone="primary"
            onPress={() => router.push('/(farmer)/livestock')}
          />
          <StatCard
            label="For sale"
            value={stats.forSale}
            icon="pricetag"
            tone="info"
            onPress={() => router.push('/(farmer)/marketplace')}
          />
          <StatCard
            label="Verified"
            value={stats.verified}
            icon="shield-checkmark"
            tone="success"
            hint={`${stats.total - stats.verified} not yet verified`}
          />
          <StatCard
            label="Pending offers"
            value={stats.pendingOffers}
            icon="chatbubble-ellipses"
            tone="warning"
            onPress={() => router.push('/(farmer)/sales')}
          />
          <StatCard
            label="Awaiting vet check"
            value={stats.pendingVetChecks}
            icon="hourglass"
            tone="warning"
          />
          <StatCard label="Sold" value={stats.sold} icon="checkmark-done" tone="default" />
        </View>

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
                Earnings this month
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
          <SectionHeader
            title="Recent activity"
            actionLabel="See all"
            onAction={() => router.push('/(farmer)/sales')}
          />
          {activity.length > 0 ? (
            <ActivityFeed
              items={activity.map((row) => ({
                id: row.id,
                icon: row.icon as never,
                title: row.title,
                meta: row.meta,
                tone: row.tone,
              }))}
            />
          ) : (
            <View style={styles.emptyFeed}>
              <Text variant="body" color="secondary">
                Nothing yet. Register your first animal to get started.
              </Text>
            </View>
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
    actions: { marginTop: theme.spacing.lg },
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
    emptyFeed: {
      padding: theme.spacing.lg,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: theme.colors.border,
    },
  });
