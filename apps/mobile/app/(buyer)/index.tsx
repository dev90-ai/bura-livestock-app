/**
 * Trader / processor home.
 *
 * PHASE 1: shell only. Note the earth-toned accent on the processing card --
 * brief 5 asks that processing screens shift toward `earth` so the user feels
 * they have moved to a different stage of the chain, while keeping the same
 * layout language.
 */

import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { StatusPill } from '@/components/ui/StatusPill';
import { Text } from '@/components/ui/Text';
import { useLogout } from '@/features/auth/useAuth';
import { useProfile } from '@/stores/session';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import {
  PROCESSING_STATUS_PRESENTATION,
  ProcessingStatus,
  TRANSACTION_STATUS_PRESENTATION,
  TransactionStatus,
  type Theme,
} from '@bura/core';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function BuyerHome() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const profile = useProfile();
  const logout = useLogout();

  return (
    <Screen scroll bleed>
      <View style={[styles.header, { paddingTop: insets.top + theme.spacing.xl }]}>
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <Text variant="body" color="onBrand" style={styles.greeting}>
              Karibu
            </Text>
            <Text variant="h1" color="onBrand">
              {profile?.fullName ?? ''}
            </Text>
            <Text variant="caption" color="onBrand" style={styles.location}>
              Verified trader · {profile?.locationPath?.county}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sign out"
            onPress={() => logout.mutate()}
            style={styles.headerAction}
          >
            <Ionicons name="log-out-outline" size={22} color={theme.colors.textOnBrand} />
          </Pressable>
        </View>
      </View>

      <View style={styles.body}>
        <Card>
          <View style={styles.cardHeader}>
            <Ionicons name="checkmark-circle" size={20} color={theme.colors.success} />
            <Text variant="h3">Navigation shell ready</Text>
          </View>
          <Text variant="body" color="secondary" style={styles.cardBody}>
            Buying and processing share one account and one shell. The dashboard arrives with
            the marketplace in phase 8.
          </Text>
          <View style={styles.pillRow}>
            <StatusPill
              presentation={TRANSACTION_STATUS_PRESENTATION[TransactionStatus.OFFER_MADE]}
            />
            <StatusPill
              presentation={
                TRANSACTION_STATUS_PRESENTATION[TransactionStatus.PAYMENT_CONFIRMED]
              }
            />
          </View>
        </Card>

        <Card style={styles.processingCard}>
          <View style={styles.cardHeader}>
            <Ionicons name="business" size={20} color={theme.colors.processing} />
            <Text variant="h3" color="processing">
              Processing
            </Text>
          </View>
          <Text variant="body" color="secondary" style={styles.cardBody}>
            From arrival scan through inspection and slaughter to a meat batch that traces back
            to the source animal. Phase 12.
          </Text>
          <View style={styles.pillRow}>
            <StatusPill
              presentation={PROCESSING_STATUS_PRESENTATION[ProcessingStatus.RECEIVED]}
            />
            <StatusPill
              presentation={
                PROCESSING_STATUS_PRESENTATION[ProcessingStatus.POST_MORTEM_PASSED]
              }
            />
            <StatusPill
              presentation={PROCESSING_STATUS_PRESENTATION[ProcessingStatus.PROCESSED]}
            />
          </View>
        </Card>
      </View>
    </Screen>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    header: {
      backgroundColor: theme.colors.brandSurface,
      paddingHorizontal: theme.screenPadding,
      paddingBottom: theme.spacing.xxl,
      borderBottomLeftRadius: theme.radius.xxl,
      borderBottomRightRadius: theme.radius.xxl,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: theme.spacing.lg,
    },
    headerText: { flex: 1 },
    greeting: { opacity: 0.85 },
    location: { opacity: 0.8, marginTop: theme.spacing.xs },
    headerAction: {
      width: theme.minTouchTarget,
      height: theme.minTouchTarget,
      borderRadius: theme.radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'rgba(255,255,255,0.14)',
    },
    body: {
      paddingHorizontal: theme.screenPadding,
      paddingTop: theme.spacing.xl,
      gap: theme.spacing.lg,
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    cardBody: { marginTop: theme.spacing.sm },
    pillRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.lg,
    },
    processingCard: {
      borderLeftWidth: 3,
      borderLeftColor: theme.colors.processing,
    },
  });
