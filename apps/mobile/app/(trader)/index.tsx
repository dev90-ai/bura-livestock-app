/**
 * Trader home.
 *
 * Market availability first, then the trader's own position — offers out,
 * accepted, purchased — then the newest listings, because a trader's day
 * starts with "what came on the market since I last looked?".
 */

import { useMarketplace, useMyAnimals } from '@/features/livestock/useLivestock';
import { traderFigures } from '@/features/livestock/dashboardStats';
import { RoleHeader } from '@/components/dashboard/RoleHeader';
import { useUnreadCount } from '@/features/notifications/useNotifications';
import { QuickActions, SectionHeader } from '@/components/dashboard/Section';
import { AnimalRow } from '@/components/livestock/AnimalRow';
import { StatCard } from '@/components/ui/StatCard';
import { Text } from '@/components/ui/Text';
import { useProfile } from '@/stores/session';
import { useThemedStyles } from '@/theme/ThemeProvider';
import { RoleAccent, VerificationStatus, type Theme } from '@bura/core';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

export default function TraderHome() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const profile = useProfile();
  const { t } = useTranslation();
  const { data: unreadCount = 0 } = useUnreadCount();

  const { data: MARKET_ANIMALS = [] } = useMarketplace();
  const { data: mine = [] } = useMyAnimals();
  const stats = useMemo(() => traderFigures(MARKET_ANIMALS, mine), [MARKET_ANIMALS, mine]);
  const newest = useMemo(() => MARKET_ANIMALS.slice(0, 5), []);

  const unverified = profile?.verificationStatus !== VerificationStatus.VERIFIED;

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

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {unverified && (
          <View style={styles.warning}>
            <Text variant="captionMedium" color="warning">
              Your business account is still being verified
            </Text>
            <Text variant="caption" color="secondary">
              You can browse and scan animals, but offers are capped until the county approves
              your documents.
            </Text>
          </View>
        )}

        <View style={styles.stats}>
          <StatCard
            label="Available animals"
            value={stats.availableAnimals}
            icon="storefront"
            tone="primary"
            onPress={() => router.push('/(trader)/market')}
          />
          <StatCard
            label="Active offers"
            value={stats.activeOffers}
            icon="chatbubble-ellipses"
            tone="warning"
            onPress={() => router.push('/(trader)/purchases')}
          />
          <StatCard
            label="Accepted"
            value={stats.acceptedOffers}
            icon="checkmark-circle"
            tone="success"
            hint="Awaiting payment"
          />
          <StatCard
            label="Purchased"
            value={stats.purchased}
            icon="bag-handle"
            tone="info"
            onPress={() => router.push('/(trader)/purchases')}
          />
        </View>

        <View style={styles.actions}>
          <QuickActions
            accent={RoleAccent.ACCENT}
            actions={[
              {
                key: 'browse',
                label: 'Browse market',
                icon: 'storefront',
                primary: true,
                onPress: () => router.push('/(trader)/market'),
              },
              {
                key: 'scan',
                label: 'Scan animal',
                icon: 'qr-code',
                onPress: () => router.push('/(trader)/scan'),
              },
            ]}
          />
        </View>

        <View style={styles.spend}>
          <View>
            <Text variant="caption" color="secondary">
              Spend this month
            </Text>
            <Text variant="numericLarge" tabular>
              KSh {stats.spendThisMonth.toLocaleString()}
            </Text>
          </View>
          <Text variant="caption" color="muted">
            {stats.purchased} animals
          </Text>
        </View>

        <View style={styles.section}>
          <SectionHeader
            title="New on the market"
            actionLabel="See all"
            onAction={() => router.push('/(trader)/market')}
          />
          <View style={styles.list}>
            {newest.map((animal) => (
              <AnimalRow
                key={animal.id}
                animal={{ ...animal, price: animal.askingPrice }}
                onPress={() => router.push('/(trader)/market')}
              />
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.colors.background },
    content: { padding: theme.screenPadding, paddingBottom: theme.spacing.xxxl },
    warning: {
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.warningTint,
      marginBottom: theme.spacing.lg,
      gap: 2,
    },
    stats: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
    actions: { marginTop: theme.spacing.lg },
    spend: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      marginTop: theme.spacing.lg,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    section: { marginTop: theme.spacing.xl },
    list: {
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border,
      overflow: 'hidden',
    },
  });
