/**
 * Payout number.
 *
 * Where a seller wants sale proceeds sent. Separate from the sign-in phone on
 * purpose: the number somebody logs in with is not always the number holding
 * their M-Pesa float, and a co-operative or a family often has one handset for
 * the app and another for the money.
 *
 * Buyer payments are collected through the county paybill and settled onward to
 * the seller, so this number is what decides which handset the money lands on.
 * It is worth stating on the screen, because a number entered once and never
 * checked again is how a payout goes to a phone somebody has stopped using.
 */

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ScreenHeader } from '@/components/ui/ListKit';
import { Text } from '@/components/ui/Text';
import {
  formatPayoutPhone,
  usePayoutPhone,
  useSetPayoutPhone,
} from '@/features/profile/usePayoutPhone';
import { useProfile } from '@/stores/session';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import type { Theme } from '@bura/core';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

export default function PayoutNumber() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const profile = useProfile();

  const { data: stored, isLoading } = usePayoutPhone();
  const save = useSetPayoutPhone();

  const [phone, setPhone] = useState('');
  const [touched, setTouched] = useState(false);
  const [saved, setSaved] = useState(false);

  // Prefill once the stored number arrives, without stamping on typing.
  useEffect(() => {
    if (stored === undefined) return;
    setPhone(formatPayoutPhone(stored));
  }, [stored]);

  const digits = phone.replace(/[^0-9]/g, '');
  const empty = digits === '';
  const valid =
    empty ||
    (digits.startsWith('254') && digits.length === 12) ||
    (digits.startsWith('0') && digits.length === 10) ||
    digits.length === 9;

  const showError = touched && !valid;

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Payout number"
        subtitle="Where your sales are paid"
        onBack={() => router.back()}
      />

      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {isLoading ? (
            <View style={styles.loading}>
              <ActivityIndicator color={theme.colors.actionPrimary} />
            </View>
          ) : (
            <>
              <Input
                label="M-Pesa number"
                value={phone}
                onChangeText={(next) => {
                  setPhone(next);
                  setTouched(true);
                  setSaved(false);
                }}
                keyboardType="phone-pad"
                placeholder="07XX XXX XXX"
                icon="phone-portrait-outline"
                error={showError ? 'Enter a Kenyan mobile number.' : undefined}
              />

              <Text variant="caption" color="muted" style={styles.hint}>
                This can be different from the number you sign in with
                {profile?.phone === undefined || profile.phone === null
                  ? ''
                  : ` (${profile.phone})`}
                . Leave it empty to remove it.
              </Text>

              {saved && (
                <View style={styles.saved}>
                  <Ionicons name="checkmark-circle" size={16} color={theme.colors.success} />
                  <Text variant="caption" color="success" style={styles.savedText}>
                    Saved.
                  </Text>
                </View>
              )}

              <Button
                label={empty ? 'Remove number' : 'Save'}
                icon="save-outline"
                loading={save.isPending}
                disabled={save.isPending || !valid}
                onPress={() => {
                  setTouched(true);
                  if (!valid) return;
                  save.mutate(empty ? null : phone, {
                    onSuccess: () => setSaved(true),
                    onError: (error) => Alert.alert('Could not save it', error.message),
                  });
                }}
                style={styles.save}
              />

              {/*
                Where the money actually lands, said on the screen rather than
                left to be assumed. A number entered once and never checked
                again is how a payout reaches a handset somebody has stopped
                using.
              */}
              <View style={styles.note}>
                <Ionicons
                  name="information-circle-outline"
                  size={15}
                  color={theme.colors.textMuted}
                />
                <Text variant="caption" color="secondary" style={styles.noteText}>
                  Payments from buyers are collected through the county paybill and paid
                  out to this number. Keeping it current is what makes sure your money
                  reaches the right handset.
                </Text>
              </View>

              <View style={styles.note}>
                <Ionicons name="lock-closed-outline" size={15} color={theme.colors.textMuted} />
                <Text variant="caption" color="secondary" style={styles.noteText}>
                  Only you and the county office can see this number. It is never shown to
                  buyers or other users.
                </Text>
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.colors.background },
    fill: { flex: 1 },
    content: { padding: theme.screenPadding, paddingBottom: theme.spacing.xxxl },
    loading: { paddingVertical: theme.spacing.giant, alignItems: 'center' },
    hint: { marginTop: -theme.spacing.xs },
    saved: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      marginTop: theme.spacing.md,
    },
    savedText: { flex: 1 },
    save: { marginTop: theme.spacing.lg },
    note: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.lg,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.border,
    },
    noteText: { flex: 1 },
  });
