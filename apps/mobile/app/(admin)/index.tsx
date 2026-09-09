/**
 * Administrator overview.
 *
 * The dashboard cards of brief 12, in their mobile form. Figures come from the
 * mock adapter for now; phase 14 wires them to real aggregates and adds the
 * charts, which belong on the web console rather than a phone.
 *
 * The permission notice at the bottom is not decoration -- a veterinary officer
 * and a county administrator see genuinely different things, and the screen
 * says which one you are.
 */

import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { useLogout } from '@/features/auth/useAuth';
import { useProfile } from '@/stores/session';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import { AdminScope, type Theme } from '@bura/core';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface Metric {
  readonly label: string;
  readonly value: string;
  readonly icon: keyof typeof Ionicons.glyphMap;
  readonly tone: 'primary' | 'warning' | 'danger' | 'processing' | 'info';
}

/** Placeholder aggregates. Replaced by real queries in phase 14. */
const METRICS: readonly Metric[] = [
  { label: 'Registered animals', value: '4,182', icon: 'albums', tone: 'primary' },
  { label: 'Pending verifications', value: '37', icon: 'hourglass', tone: 'warning' },
  { label: 'Active listings', value: '214', icon: 'pricetag', tone: 'primary' },
  { label: 'Flagged or stolen', value: '6', icon: 'alert-circle', tone: 'danger' },
  { label: 'Meat batches', value: '892', icon: 'cube', tone: 'processing' },
  { label: 'Open disputes', value: '3', icon: 'warning', tone: 'danger' },
];

const QUEUES: readonly { label: string; count: number; icon: keyof typeof Ionicons.glyphMap }[] =
  [
    { label: 'Account verifications awaiting review', count: 12, icon: 'person-add' },
    { label: 'Animal health verifications', count: 19, icon: 'medkit' },
    { label: 'Movement permit requests', count: 6, icon: 'navigate' },
    { label: 'Theft reports under investigation', count: 4, icon: 'flag' },
  ];

export default function AdminOverview() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const profile = useProfile();
  const logout = useLogout();

  const scope = profile?.adminScope ?? AdminScope.COUNTY_ADMIN;
  const isVet = scope === AdminScope.VET_OFFICER;

  const toneColor = (tone: Metric['tone']): string => {
    switch (tone) {
      case 'warning':
        return theme.colors.warningText;
      case 'danger':
        return theme.colors.danger;
      case 'processing':
        return theme.colors.processing;
      case 'info':
        return theme.colors.info;
      case 'primary':
        return theme.colors.actionPrimary;
    }
  };

  return (
    <Screen scroll bleed>
      <View style={[styles.header, { paddingTop: insets.top + theme.spacing.xl }]}>
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <View style={styles.scopeChip}>
              <Ionicons name="shield-checkmark" size={13} color={theme.colors.accent} />
              <Text variant="caption" color="onBrand">
                {isVet ? 'Veterinary officer' : 'County administrator'}
              </Text>
            </View>
            <Text variant="h1" color="onBrand" style={styles.name}>
              {profile?.fullName ?? ''}
            </Text>
            <Text variant="caption" color="onBrand" style={styles.location}>
              {profile?.locationPath?.county} County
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
        <Text variant="h3">County at a glance</Text>
        <View style={styles.metrics}>
          {METRICS.map((metric) => (
            <Card key={metric.label} style={styles.metricCard}>
              <Ionicons name={metric.icon} size={20} color={toneColor(metric.tone)} />
              <Text variant="numericLarge" style={styles.metricValue} tabular>
                {metric.value}
              </Text>
              <Text variant="caption" color="secondary" numberOfLines={2}>
                {metric.label}
              </Text>
            </Card>
          ))}
        </View>

        <Text variant="h3" style={styles.sectionTitle}>
          Waiting on you
        </Text>
        <Card bleed>
          {QUEUES.map((queue, index) => (
            <View
              key={queue.label}
              style={[styles.queueRow, index > 0 && styles.queueRowDivided]}
            >
              <View style={styles.queueIcon}>
                <Ionicons name={queue.icon} size={18} color={theme.colors.actionPrimary} />
              </View>
              <Text variant="body" style={styles.queueLabel}>
                {queue.label}
              </Text>
              <View style={styles.queueBadge}>
                <Text variant="captionMedium" color="action" tabular>
                  {queue.count}
                </Text>
              </View>
            </View>
          ))}
        </Card>

        <Card style={styles.permissionCard}>
          <View style={styles.permissionHeader}>
            <Ionicons name="lock-closed" size={18} color={theme.colors.accentText} />
            <Text variant="h3">Your permissions</Text>
          </View>
          <Text variant="body" color="secondary" style={styles.permissionBody}>
            {isVet
              ? 'As a veterinary officer you can verify animal health, issue and revoke movement permits, and raise outbreak alerts. You cannot manage user accounts, resolve disputes or change system settings.'
              : 'As a county administrator you can approve account and business verification, resolve disputes, suspend accounts, and issue permits. Changing a user’s role and editing system settings are reserved to a system administrator.'}
          </Text>
          <Text variant="caption" color="muted" style={styles.permissionNote}>
            These limits are enforced by the database, not by this screen. Full detail is in
            docs/PERMISSIONS.md.
          </Text>
        </Card>

        <Card style={styles.noticeCard}>
          <View style={styles.permissionHeader}>
            <Ionicons name="desktop-outline" size={18} color={theme.colors.info} />
            <Text variant="h3">Read-only on mobile</Text>
          </View>
          <Text variant="body" color="secondary" style={styles.permissionBody}>
            User management, reports and the analytics charts live in the web console, which is
            phase 14. This view exists so you can check figures and verify a tag in the field.
          </Text>
        </Card>
      </View>
    </Screen>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    header: {
      backgroundColor: theme.colors.brandSurfaceDeep,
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
    scopeChip: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: theme.spacing.xs,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 3,
      borderRadius: theme.radius.pill,
      backgroundColor: 'rgba(255,255,255,0.14)',
    },
    name: { marginTop: theme.spacing.sm },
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
    metrics: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.md,
    },
    metricCard: {
      // Two per row, accounting for the 12px gap.
      width: '47.5%',
      flexGrow: 1,
      gap: theme.spacing.xs,
    },
    metricValue: {
      marginTop: theme.spacing.xs,
    },
    sectionTitle: {
      marginTop: theme.spacing.md,
    },
    queueRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
      minHeight: theme.minTouchTarget,
    },
    queueRowDivided: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border,
    },
    queueIcon: {
      width: 34,
      height: 34,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.actionPrimaryTint,
      alignItems: 'center',
      justifyContent: 'center',
    },
    queueLabel: { flex: 1 },
    queueBadge: {
      minWidth: 30,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 2,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.actionPrimaryTint,
      alignItems: 'center',
    },
    permissionCard: {
      borderLeftWidth: 3,
      borderLeftColor: theme.colors.accent,
    },
    noticeCard: {
      borderLeftWidth: 3,
      borderLeftColor: theme.colors.info,
    },
    permissionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    permissionBody: {
      marginTop: theme.spacing.sm,
    },
    permissionNote: {
      marginTop: theme.spacing.md,
    },
  });
