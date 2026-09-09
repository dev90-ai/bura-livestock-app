/**
 * Administrator — user record.
 *
 * Account details, activity, and the actions an administrator can take.
 *
 * There is deliberately no delete. A farmer who has sold animals is referenced
 * by every transaction, ownership row and trace event in those chains; removing
 * them would break traceability for meat already in the market. Suspend and
 * deactivate are reversible and preserve the record.
 *
 * Changing a role is possible but sits behind its own confirmation, because it
 * moves someone between permission sets and always writes to the audit log.
 */

import { userById } from '@/api/mock/records';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ListKit';
import { StatusPill } from '@/components/ui/StatusPill';
import { Text } from '@/components/ui/Text';
import { accentColor, accentTint } from '@/components/navigation/TabBar';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import {
  AccountStatus,
  UserRole,
  VERIFICATION_STATUS_PRESENTATION,
  VerificationStatus,
  roleSpec,
  type Theme,
  type Uuid,
} from '@bura/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type PendingAction = 'SUSPEND' | 'REACTIVATE' | 'DEACTIVATE' | 'APPROVE' | 'REJECT' | null;

export default function AdminUserDetail() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();

  const user = useMemo(() => userById((id ?? '') as Uuid), [id]);

  /** Local overrides, so an action visibly takes effect during a walkthrough. */
  const [status, setStatus] = useState<AccountStatus | null>(null);
  const [verification, setVerification] = useState<VerificationStatus | null>(null);
  const [pending, setPending] = useState<PendingAction>(null);
  const [toast, setToast] = useState<string | null>(null);

  if (user === undefined) {
    return (
      <View style={styles.root}>
        <ScreenHeader title="User" onBack={() => router.back()} />
        <EmptyState
          icon="person-outline"
          title="Account not found"
          description="No account exists with that identifier."
          actionLabel="Back to users"
          onAction={() => router.back()}
        />
      </View>
    );
  }

  const spec = roleSpec(user.role);
  const accent = accentColor(spec.accent, theme.colors);
  const tint = accentTint(spec.accent, theme.colors);

  const currentStatus = status ?? user.status;
  const currentVerification = verification ?? user.verification;
  const active = currentStatus === AccountStatus.ACTIVE;

  const initials = user.name
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0] ?? '')
    .join('')
    .toUpperCase();

  const facts: readonly (readonly [string, string])[] = [
    ['Role', t(spec.titleKey)],
    ['Phone', user.phone],
    ...(user.email === null ? [] : ([['Email', user.email]] as const)),
    ...(user.ward === null ? [] : ([['Ward', user.ward]] as const)),
    [
      'Joined',
      new Date(user.joined).toLocaleDateString('en-KE', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
    ],
    ['Animals', String(user.animalCount)],
    ['Transactions', String(user.transactions)],
  ];

  function apply(action: Exclude<PendingAction, null>) {
    switch (action) {
      case 'SUSPEND':
        setStatus(AccountStatus.SUSPENDED);
        setToast('Account suspended. Written to the audit log.');
        break;
      case 'REACTIVATE':
        setStatus(AccountStatus.ACTIVE);
        setToast('Account reactivated.');
        break;
      case 'DEACTIVATE':
        setStatus(AccountStatus.DEACTIVATED);
        setToast('Account deactivated. History preserved.');
        break;
      case 'APPROVE':
        setVerification(VerificationStatus.VERIFIED);
        setToast('Verification approved. This account can now trade.');
        break;
      case 'REJECT':
        setVerification(VerificationStatus.REJECTED);
        setToast('Verification rejected.');
        break;
    }
    setPending(null);
  }

  return (
    <View style={styles.root}>
      <ScreenHeader title={user.name} subtitle={t(spec.titleKey)} onBack={() => router.back()} />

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
              {user.name}
            </Text>
            <Text variant="caption" color="secondary" numberOfLines={1}>
              {user.subtitle}
            </Text>
            <View style={styles.pills}>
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
                presentation={VERIFICATION_STATUS_PRESENTATION[currentVerification]}
                size="small"
              />
              {!active && (
                <View style={[styles.statusChip, { backgroundColor: theme.colors.dangerTint }]}>
                  <Text variant="micro" color="danger">
                    {currentStatus === AccountStatus.SUSPENDED ? 'Suspended' : 'Deactivated'}
                  </Text>
                </View>
              )}
            </View>
          </View>
        </View>

        {toast !== null && (
          <View style={styles.toast}>
            <Ionicons name="checkmark-circle" size={16} color={theme.colors.success} />
            <Text variant="caption" color="secondary" style={styles.toastText}>
              {toast}
            </Text>
          </View>
        )}

        <Text variant="h3" style={styles.sectionTitle}>
          Account
        </Text>
        <View style={styles.card}>
          {facts.map(([label, value], index) => (
            <View key={label} style={[styles.factRow, index > 0 && styles.divided]}>
              <Text variant="caption" color="secondary" style={styles.factLabel}>
                {label}
              </Text>
              <Text variant="bodyMedium" style={styles.factValue} numberOfLines={1}>
                {value}
              </Text>
            </View>
          ))}
        </View>

        {currentVerification === VerificationStatus.PENDING && (
          <>
            <Text variant="h3" style={styles.sectionTitle}>
              Verification queue
            </Text>
            <View style={styles.card}>
              <View style={styles.docRow}>
                <Ionicons name="document-text" size={16} color={theme.colors.info} />
                <Text variant="bodyMedium" style={styles.docText}>
                  Business licence, KRA PIN certificate
                </Text>
                <Text variant="caption" color="muted">
                  Submitted
                </Text>
              </View>
              <View style={styles.verifyActions}>
                <Button
                  label="Approve"
                  icon="checkmark"
                  size="medium"
                  onPress={() => setPending('APPROVE')}
                />
                <Button
                  label="Reject"
                  icon="close"
                  variant="secondary"
                  size="medium"
                  onPress={() => setPending('REJECT')}
                />
              </View>
            </View>
          </>
        )}

        <Text variant="h3" style={styles.sectionTitle}>
          Account actions
        </Text>
        <View style={styles.actions}>
          {active ? (
            <>
              <Button
                label="Suspend account"
                icon="pause-circle-outline"
                variant="secondary"
                onPress={() => setPending('SUSPEND')}
              />
              <Button
                label="Deactivate account"
                icon="archive-outline"
                variant="danger"
                onPress={() => setPending('DEACTIVATE')}
              />
            </>
          ) : (
            <Button
              label="Reactivate account"
              icon="play-circle-outline"
              onPress={() => setPending('REACTIVATE')}
            />
          )}
        </View>

        <View style={styles.note}>
          <Ionicons name="lock-closed" size={14} color={theme.colors.textMuted} />
          <Text variant="caption" color="secondary" style={styles.noteText}>
            Accounts are never deleted. This user is referenced by every transaction and trace
            event they took part in, and removing them would break traceability for meat
            already in the market. Suspending and deactivating are reversible and keep the
            history intact.
          </Text>
        </View>

        {user.role !== UserRole.ADMIN && (
          <View style={styles.note}>
            <Ionicons name="swap-horizontal" size={14} color={theme.colors.textMuted} />
            <Text variant="caption" color="secondary" style={styles.noteText}>
              Changing a role moves this person between permission sets and is reserved to a
              system administrator. Every change is written to the audit log with the officer
              who made it.
            </Text>
          </View>
        )}
      </ScrollView>

      <ConfirmSheet
        action={pending}
        userName={user.name}
        onCancel={() => setPending(null)}
        onConfirm={apply}
      />
    </View>
  );
}

function ConfirmSheet({
  action,
  userName,
  onCancel,
  onConfirm,
}: {
  action: PendingAction;
  userName: string;
  onCancel: () => void;
  onConfirm: (action: Exclude<PendingAction, null>) => void;
}) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();

  if (action === null) return null;

  const copy: Record<
    Exclude<PendingAction, null>,
    { title: string; body: string; label: string; danger: boolean }
  > = {
    SUSPEND: {
      title: 'Suspend this account?',
      body: `${userName} will be signed out and unable to trade. Their records stay intact and you can reactivate at any time.`,
      label: 'Suspend',
      danger: false,
    },
    DEACTIVATE: {
      title: 'Deactivate this account?',
      body: `${userName} will lose access. Their animals, transactions and trace history are preserved so existing traceability chains stay complete.`,
      label: 'Deactivate',
      danger: true,
    },
    REACTIVATE: {
      title: 'Reactivate this account?',
      body: `${userName} will regain access with the same role and permissions as before.`,
      label: 'Reactivate',
      danger: false,
    },
    APPROVE: {
      title: 'Approve verification?',
      body: `${userName} will be able to trade without an offer ceiling. Confirm their documents are genuine before approving.`,
      label: 'Approve',
      danger: false,
    },
    REJECT: {
      title: 'Reject verification?',
      body: `${userName} will be told their documents were not accepted and can submit again.`,
      label: 'Reject',
      danger: true,
    },
  };

  const c = copy[action];

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onCancel}>
      <Pressable style={styles.scrim} accessibilityLabel="Cancel" onPress={onCancel} />
      <View style={styles.sheetWrap} pointerEvents="box-none">
        <View style={[styles.sheet, { paddingBottom: insets.bottom + theme.spacing.lg }]}>
          <Text variant="h2" align="center">
            {c.title}
          </Text>
          <Text variant="body" color="secondary" align="center" style={styles.sheetBody}>
            {c.body}
          </Text>
          <View style={styles.sheetActions}>
            <Button
              label={c.label}
              variant={c.danger ? 'danger' : 'primary'}
              onPress={() => onConfirm(action)}
            />
            <Button label="Cancel" variant="ghost" onPress={onCancel} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.colors.background },
    content: { padding: theme.screenPadding },
    identity: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md },
    avatar: {
      width: 54,
      height: 54,
      borderRadius: theme.radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    identityText: { flex: 1, gap: 2 },
    pills: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.xs, marginTop: 3 },
    roleChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 3,
      borderRadius: theme.radius.pill,
    },
    statusChip: {
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 3,
      borderRadius: theme.radius.pill,
    },
    toast: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.lg,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.successTint,
    },
    toastText: { flex: 1 },
    sectionTitle: { marginTop: theme.spacing.xl, marginBottom: theme.spacing.sm },
    card: {
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
      overflow: 'hidden',
    },
    factRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm + 1,
    },
    divided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.colors.border },
    factLabel: { width: 96 },
    factValue: { flex: 1 },
    docRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
    },
    docText: { flex: 1 },
    verifyActions: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      paddingTop: 0,
    },
    actions: { gap: theme.spacing.sm },
    note: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.lg,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.surfaceSelected,
    },
    noteText: { flex: 1 },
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
    },
    sheetBody: { marginTop: theme.spacing.sm },
    sheetActions: { marginTop: theme.spacing.xl, gap: theme.spacing.sm },
  });
