/**
 * Farmer home.
 *
 * PHASE 1: renders the brand header and the shell status so the theme,
 * typography and token system are demonstrable end to end. Phase 3 replaces the
 * body with the real dashboard -- herd totals, pending offers, alerts.
 */

import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { StatusPill } from '@/components/ui/StatusPill';
import { Text } from '@/components/ui/Text';
import { useLogout } from '@/features/auth/useAuth';
import { setLanguage } from '@/i18n';
import { useProfile } from '@/stores/session';
import { useTheme, useThemePreference, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import {
  ANIMAL_STATUS_PRESENTATION,
  AnimalStatus,
  Language,
  VERIFICATION_STATUS_PRESENTATION,
  VerificationStatus,
  type Theme,
} from '@bura/core';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

export default function FarmerHome() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const profile = useProfile();
  const logout = useLogout();
  const { preference, setPreference } = useThemePreference();
  const { t, i18n } = useTranslation();

  const firstName = profile?.fullName.split(' ')[0] ?? '';

  return (
    <Screen scroll bleed>
      <View style={[styles.header, { paddingTop: insets.top + theme.spacing.xl }]}>
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <Text variant="body" color="onBrand" style={styles.greeting}>
              Karibu
            </Text>
            <Text variant="h1" color="onBrand">
              {firstName}
            </Text>
            <Text variant="caption" color="onBrand" style={styles.location}>
              {profile?.locationPath?.ward} ward, {profile?.locationPath?.county}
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
            <Ionicons
              name="checkmark-circle"
              size={20}
              color={theme.colors.success}
            />
            <Text variant="h3">Navigation shell ready</Text>
          </View>
          <Text variant="body" color="secondary" style={styles.cardBody}>
            Phase 1 is complete: design tokens, typography, the role-aware tab shell and the
            raised scan action. The dashboard that belongs here arrives in phase 3.
          </Text>
        </Card>

        <Card>
          <Text variant="h3" style={styles.sectionTitle}>
            Status badges
          </Text>
          <Text variant="caption" color="secondary" style={styles.sectionHint}>
            Colour, icon and word together, so meaning survives bright sunlight and colour
            blindness.
          </Text>
          <View style={styles.pillRow}>
            <StatusPill
              presentation={VERIFICATION_STATUS_PRESENTATION[VerificationStatus.VERIFIED]}
            />
            <StatusPill
              presentation={ANIMAL_STATUS_PRESENTATION[AnimalStatus.AVAILABLE_FOR_SALE]}
            />
            <StatusPill presentation={ANIMAL_STATUS_PRESENTATION[AnimalStatus.OFFER_PENDING]} />
            <StatusPill presentation={ANIMAL_STATUS_PRESENTATION[AnimalStatus.IN_TRANSIT]} />
            <StatusPill presentation={ANIMAL_STATUS_PRESENTATION[AnimalStatus.PROCESSED]} />
            <StatusPill presentation={ANIMAL_STATUS_PRESENTATION[AnimalStatus.STOLEN]} />
          </View>
        </Card>

        <Card>
          <Text variant="h3" style={styles.sectionTitle}>
            Appearance
          </Text>
          <View style={styles.toggleRow}>
            {(['system', 'light', 'dark'] as const).map((option) => (
              <Pressable
                key={option}
                accessibilityRole="radio"
                accessibilityState={{ selected: preference === option }}
                onPress={() => setPreference(option)}
                style={[styles.toggle, preference === option && styles.toggleActive]}
              >
                <Text
                  variant="captionMedium"
                  color={preference === option ? 'action' : 'secondary'}
                >
                  {option === 'system' ? 'System' : option === 'light' ? 'Light' : 'Dark'}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text variant="h3" style={styles.sectionTitle}>
            Language
          </Text>
          <View style={styles.toggleRow}>
            {[Language.EN, Language.SW].map((code) => (
              <Pressable
                key={code}
                accessibilityRole="radio"
                accessibilityState={{ selected: i18n.language === code }}
                onPress={() => void setLanguage(code)}
                style={[styles.toggle, i18n.language === code && styles.toggleActive]}
              >
                <Text
                  variant="captionMedium"
                  color={i18n.language === code ? 'action' : 'secondary'}
                >
                  {code === Language.EN ? 'English' : 'Kiswahili'}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text variant="caption" color="muted" style={styles.sectionHint}>
            {t('nav.livestock')} · {t('nav.marketplace')} · {t('nav.scan')}
          </Text>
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
    headerText: {
      flex: 1,
    },
    greeting: {
      opacity: 0.85,
    },
    location: {
      opacity: 0.8,
      marginTop: theme.spacing.xs,
    },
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
    cardBody: {
      marginTop: theme.spacing.sm,
    },
    sectionTitle: {
      marginBottom: theme.spacing.xs,
    },
    sectionHint: {
      marginBottom: theme.spacing.md,
    },
    pillRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
    },
    toggleRow: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
      marginBottom: theme.spacing.lg,
    },
    toggle: {
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.sm + 2,
      borderRadius: theme.radius.pill,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    toggleActive: {
      borderColor: theme.colors.actionPrimary,
      backgroundColor: theme.colors.actionPrimaryTint,
    },
  });
