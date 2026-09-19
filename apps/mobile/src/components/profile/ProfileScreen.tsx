/**
 * Profile, shared by all five roles.
 *
 * Account details, the settings a user actually changes, and sign-out. Roles
 * differ only in the extra rows they pass in — a vet shows a registration
 * number, a processor shows a facility — so the layout, the settings and the
 * sign-out behaviour stay identical everywhere.
 *
 * Sign-out is a confirmed action. Brief 16 asks that destructive and financial
 * actions name their exact consequence, and on a shared phone signing out of
 * the wrong account mid-market is a genuine annoyance.
 */

import { accentColor, accentTint } from '@/components/navigation/TabBar';
import { Button } from '@/components/ui/Button';
import { ScreenHeader } from '@/components/ui/ListKit';
import { StatusPill } from '@/components/ui/StatusPill';
import { Text } from '@/components/ui/Text';
import { useLogout } from '@/features/auth/useAuth';
import { useReportExport } from '@/features/reports/useReport';
import { setLanguage } from '@/i18n';
import { useProfile } from '@/stores/session';
import { useTheme, useThemePreference, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import {
  Language,
  UserRole,
  VERIFICATION_STATUS_PRESENTATION,
  roleSpec,
  type Theme,
} from '@bura/core';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export interface ProfileDetail {
  readonly label: string;
  readonly value: string;
  /** Marks a field only the owner and an administrator may see. */
  readonly sensitive?: boolean;
}

export interface ProfileScreenProps {
  /** Role-specific rows shown under "Account". */
  details?: readonly ProfileDetail[];
  /** Extra navigable rows, e.g. "My facilities" for a processor. */
  extraRows?: readonly {
    readonly icon: keyof typeof Ionicons.glyphMap;
    readonly label: string;
    readonly hint?: string;
    /** Where tapping goes. A row without one is still to be built. */
    readonly route?: string;
  }[];
}

export function ProfileScreen({ details = [], extraRows = [] }: ProfileScreenProps) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const profile = useProfile();
  const router = useRouter();
  const logout = useLogout();
  const report = useReportExport();
  const { preference, setPreference } = useThemePreference();
  const { t, i18n } = useTranslation();

  const [confirming, setConfirming] = useState(false);

  if (profile === null) return null;

  const spec = roleSpec(profile.role);
  const accent = accentColor(spec.accent, theme.colors);
  const tint = accentTint(spec.accent, theme.colors);

  /** Each role exports a different document, so name the one they will get. */
  const reportLabel =
    profile.role === UserRole.FARMER
      ? 'Herd report'
      : profile.role === UserRole.TRADER
        ? 'Trading report'
        : profile.role === UserRole.VET_OFFICER
          ? 'Veterinary report'
          : profile.role === UserRole.PROCESSOR
            ? 'Processing report'
            : 'County livestock report';

  const initials = profile.fullName
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0] ?? '')
    .join('')
    .toUpperCase();

  const accountRows: readonly ProfileDetail[] = [
    { label: 'Phone', value: profile.phone, sensitive: true },
    ...(profile.email === null ? [] : [{ label: 'Email', value: profile.email }]),
    ...(profile.locationPath?.ward == null
      ? []
      : [{ label: 'Ward', value: `${profile.locationPath.ward}, ${profile.locationPath.county}` }]),
    ...details,
    {
      label: 'Member since',
      value: new Date(profile.createdAt).toLocaleDateString('en-KE', {
        month: 'long',
        year: 'numeric',
      }),
    },
  ];

  return (
    <View style={styles.root}>
      <ScreenHeader title="Profile" subtitle={t(spec.titleKey)} />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.identity}>
          <View style={[styles.avatar, { backgroundColor: accent }]}>
            <Text variant="h2" style={{ color: theme.colors.textOnAction }}>
              {initials}
            </Text>
          </View>
          <View style={styles.identityText}>
            <Text variant="h2" numberOfLines={1}>
              {profile.fullName}
            </Text>
            <View style={styles.identityMeta}>
              <View style={[styles.roleChip, { backgroundColor: tint }]}>
                <Ionicons
                  name={spec.icon as keyof typeof Ionicons.glyphMap}
                  size={11}
                  color={accent}
                />
                <Text variant="micro" style={{ color: accent }}>
                  {t(spec.titleKey)}
                </Text>
              </View>
              <StatusPill
                presentation={VERIFICATION_STATUS_PRESENTATION[profile.verificationStatus]}
                size="small"
              />
            </View>
            {profile.averageRating !== null && (
              <View style={styles.rating}>
                <Ionicons name="star" size={12} color={theme.colors.accent} />
                <Text variant="caption" color="secondary">
                  {profile.averageRating.toFixed(1)} · {profile.completedTransactions}{' '}
                  completed
                </Text>
              </View>
            )}
          </View>
        </View>

        <Section title="Account">
          {accountRows.map((row, index) => (
            <View key={row.label} style={[styles.row, index > 0 && styles.rowDivided]}>
              <Text variant="caption" color="secondary" style={styles.rowLabel}>
                {row.label}
              </Text>
              <Text variant="bodyMedium" style={styles.rowValue} numberOfLines={1}>
                {row.value}
              </Text>
              {row.sensitive === true && (
                <Ionicons name="lock-closed" size={12} color={theme.colors.textMuted} />
              )}
            </View>
          ))}
        </Section>
        <Text variant="caption" color="muted" style={styles.privacyNote}>
          Details marked with a lock are visible only to you and the county administrator.
          They are never shown to a buyer or through a tag scan.
        </Text>

        <Section title="Language">
          <View style={styles.toggleRow}>
            {[Language.EN, Language.SW].map((code) => {
              const active = i18n.language === code;
              return (
                <Pressable
                  key={code}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  onPress={() => void setLanguage(code)}
                  style={[
                    styles.toggle,
                    active
                      ? { backgroundColor: tint, borderColor: accent }
                      : { borderColor: theme.colors.border },
                  ]}
                >
                  <Text
                    variant="captionMedium"
                    style={{ color: active ? accent : theme.colors.textSecondary }}
                  >
                    {code === Language.EN ? 'English' : 'Kiswahili'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Section>

        <Section title="Appearance">
          <View style={styles.toggleRow}>
            {(['system', 'light', 'dark'] as const).map((option) => {
              const active = preference === option;
              return (
                <Pressable
                  key={option}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  onPress={() => setPreference(option)}
                  style={[
                    styles.toggle,
                    active
                      ? { backgroundColor: tint, borderColor: accent }
                      : { borderColor: theme.colors.border },
                  ]}
                >
                  <Text
                    variant="captionMedium"
                    style={{ color: active ? accent : theme.colors.textSecondary }}
                  >
                    {option === 'system' ? 'System' : option === 'light' ? 'Light' : 'Dark'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Section>

        {/* An address the user gave but has not proved is theirs. Password
            reset finds accounts by the confirmed address, so without this step
            a forgotten password has no way back — and reset fails silently,
            because it reports success for addresses it does not know. Worth
            asking about until it is done. */}
        {profile.email !== null && profile.emailVerifiedAt === null && (
          <Section title="Email">
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: '/confirm-email',
                  params: { email: profile.email ?? '' },
                })
              }
              style={styles.confirmRow}
            >
              <View style={[styles.linkIcon, { backgroundColor: theme.colors.warningTint }]}>
                <Ionicons name="mail-unread-outline" size={15} color={theme.colors.warningText} />
              </View>
              <View style={styles.linkText}>
                <Text variant="bodyMedium">Confirm your email</Text>
                <Text variant="caption" color="muted">
                  Needed before we can send you a password reset code
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={16}
                color={theme.colors.textMuted}
              />
            </Pressable>
          </Section>
        )}

        <Section title="Reports">
          <View style={styles.reportBlock}>
            <View style={styles.reportHeader}>
              <View style={[styles.linkIcon, { backgroundColor: tint }]}>
                <Ionicons name="document-text-outline" size={15} color={accent} />
              </View>
              <View style={styles.linkText}>
                <Text variant="bodyMedium">{reportLabel}</Text>
                <Text variant="caption" color="muted">
                  A PDF of your records as they stand right now
                </Text>
              </View>
            </View>

            {report.error !== null && (
              <Text variant="caption" color="danger">
                {report.error.message}
              </Text>
            )}

            {/* A print fallback is a success, not a silent nothing: the user
                chose "Save as PDF" and the file is in their Downloads. */}
            {report.result !== undefined && report.result.printed && (
              <Text variant="caption" color="secondary">
                Opened in the print dialog — choose “Save as PDF” to keep it.
              </Text>
            )}

            <Button
              label={report.isExporting ? 'Preparing…' : 'Download PDF'}
              variant="secondary"
              icon="download-outline"
              onPress={report.exportReport}
              loading={report.isExporting}
            />
          </View>
        </Section>

        <Section title="Settings">
          {[
            {
              icon: 'notifications-outline' as const,
              label: 'Notifications',
              hint: 'Push and SMS preferences',
            },
            {
              icon: 'finger-print-outline' as const,
              label: 'Security',
              hint: 'Biometric unlock, devices, password',
            },
            ...extraRows,
            {
              icon: 'cash-outline' as const,
              label: 'Payout number',
              hint: 'Where your sales are paid',
              route: '/payout-number',
            },
            {
              icon: 'help-circle-outline' as const,
              label: 'Help and support',
              hint: 'Guides and contact the county',
              route: '/help',
            },
          ]
            /*
             * One row per label.
             *
             * A role can declare its own version of a row in extraRows, and the
             * list below adds the ones every role gets. When both named the same
             * thing React was handed two children with the same key and warned
             * that it may duplicate or drop either — so the role's own wins and
             * the general one is dropped.
             */
            .filter(
              (row, index, all) => all.findIndex((other) => other.label === row.label) === index,
            )
            .map((row, index) => (
            <SettingsRow
              key={row.label}
              row={row}
              divided={index > 0}
              onPress={
                'route' in row && typeof row.route === 'string'
                  ? () => router.push(row.route as never)
                  : undefined
              }
            />
          ))}
        </Section>

        <View style={styles.signOut}>
          <Button
            label="Log out"
            icon="log-out-outline"
            variant="danger"
            loading={logout.isPending}
            onPress={() => setConfirming(true)}
          />
        </View>

        <Text variant="caption" color="muted" align="center" style={styles.version}>
          Bura Livestock · version 0.1.0 · Tana River County
        </Text>
      </ScrollView>

      <Modal
        visible={confirming}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirming(false)}
      >
        <Pressable
          style={styles.scrim}
          accessibilityLabel="Cancel"
          onPress={() => setConfirming(false)}
        />
        <View style={styles.sheetWrap} pointerEvents="box-none">
          <View style={[styles.sheet, { paddingBottom: insets.bottom + theme.spacing.lg }]}>
            <View style={[styles.sheetIcon, { backgroundColor: theme.colors.dangerTint }]}>
              <Ionicons name="log-out-outline" size={20} color={theme.colors.danger} />
            </View>
            <Text variant="h2" align="center">
              Log out?
            </Text>
            <Text variant="body" color="secondary" align="center" style={styles.sheetBody}>
              You will be signed out of {profile.fullName}. Anything waiting to sync stays on
              this device until you log back in.
            </Text>
            <View style={styles.sheetActions}>
              <Button
                label="Log out"
                variant="danger"
                loading={logout.isPending}
                onPress={() => {
                  setConfirming(false);
                  logout.mutate();
                }}
              />
              <Button
                label="Cancel"
                variant="ghost"
                onPress={() => setConfirming(false)}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.section}>
      <Text variant="h3" style={styles.sectionTitle}>
        {title}
      </Text>
      <View style={styles.card}>{children}</View>
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.colors.background },
    content: { padding: theme.screenPadding },
    identity: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
      paddingBottom: theme.spacing.lg,
    },
    avatar: {
      width: 56,
      height: 56,
      borderRadius: theme.radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    identityText: { flex: 1, gap: theme.spacing.xs },
    identityMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      flexWrap: 'wrap',
    },
    roleChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 3,
      borderRadius: theme.radius.pill,
    },
    rating: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs },
    section: { marginTop: theme.spacing.lg },
    sectionTitle: { marginBottom: theme.spacing.sm },
    card: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border,
      overflow: 'hidden',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm + 2,
    },
    rowDivided: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border,
    },
    rowLabel: { width: 96 },
    rowValue: { flex: 1 },
    privacyNote: { marginTop: theme.spacing.sm },
    toggleRow: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
    },
    toggle: {
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radius.pill,
      borderWidth: 1,
    },
    linkRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm + 2,
      minHeight: theme.minTouchTarget,
    },
    linkIcon: {
      width: 30,
      height: 30,
      borderRadius: theme.radius.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    linkText: { flex: 1, gap: 1 },
    confirmRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
    },
    reportBlock: {
      padding: theme.spacing.md,
      gap: theme.spacing.sm,
    },
    reportHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    signOut: { marginTop: theme.spacing.xxl },
    version: { marginTop: theme.spacing.lg },
    scrim: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: theme.colors.scrim,
    },
    sheetWrap: { flex: 1, justifyContent: 'flex-end' },
    sheet: {
      backgroundColor: theme.colors.surface,
      borderTopLeftRadius: theme.radius.xxl,
      borderTopRightRadius: theme.radius.xxl,
      padding: theme.spacing.xl,
      alignItems: 'center',
    },
    sheetIcon: {
      width: 48,
      height: 48,
      borderRadius: theme.radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: theme.spacing.md,
    },
    sheetBody: { marginTop: theme.spacing.sm },
    sheetActions: { alignSelf: 'stretch', marginTop: theme.spacing.xl, gap: theme.spacing.sm },
  });

/**
 * One row in Settings.
 *
 * A row with somewhere to go is a button with a chevron. A row without one
 * still says "Phase 2", which is honest: it exists in the design and not yet
 * in the app, and pretending otherwise by making it tappable and inert is
 * worse than admitting it.
 */
function SettingsRow({
  row,
  divided,
  onPress,
}: {
  row: { icon: keyof typeof Ionicons.glyphMap; label: string; hint?: string };
  divided: boolean;
  onPress?: () => void;
}) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const body = (
    <>
      <View style={[styles.linkIcon, { backgroundColor: theme.colors.background }]}>
        <Ionicons name={row.icon} size={15} color={theme.colors.textSecondary} />
      </View>
      <View style={styles.linkText}>
        <Text variant="bodyMedium">{row.label}</Text>
        {row.hint !== undefined && (
          <Text variant="caption" color="muted">
            {row.hint}
          </Text>
        )}
      </View>
      {onPress === undefined ? (
        <Text variant="micro" color="muted">
          Phase 2
        </Text>
      ) : (
        <Ionicons name="chevron-forward" size={16} color={theme.colors.textMuted} />
      )}
    </>
  );

  if (onPress === undefined) {
    return <View style={[styles.linkRow, divided && styles.rowDivided]}>{body}</View>;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={row.label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.linkRow,
        divided && styles.rowDivided,
        pressed && { backgroundColor: theme.colors.surfaceSelected },
      ]}
    >
      {body}
    </Pressable>
  );
}
