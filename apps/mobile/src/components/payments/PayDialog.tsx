/**
 * Paying for an animal by M-Pesa.
 *
 * Three states in one sheet, because they are one act from the buyer's point
 * of view: enter the number, wait for the PIN prompt, see the outcome. Pulling
 * them apart into screens would lose the sale behind them at the exact moment
 * the buyer is holding their phone in the other hand.
 *
 * While the prompt is live the sheet cannot be dismissed by tapping away. The
 * payment continues on Safaricom's side whatever this screen does, and a buyer
 * who dismisses it mid-PIN has no way back to the answer.
 *
 * A payment that cannot be confirmed by M-Pesa can still be recorded by hand,
 * because money reaches a seller by more routes than the prompt: cash at the
 * boma, or a transfer straight to their number. Those payments are marked as
 * manually recorded in the ledger so a report can always tell the two apart.
 */

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Text } from '@/components/ui/Text';
import {
  describePayment,
  describePaymentError,
  isPending,
  type PaymentRow,
} from '@/api/payments';
import {
  useMpesaConfig,
  useRequestMpesa,
  useSimulatePayment,
  useWatchPayment,
} from '@/features/payments/usePayments';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import type { Theme, Uuid } from '@bura/core';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

export interface PayDialogProps {
  readonly visible: boolean;
  readonly transactionId: Uuid | null;
  readonly animalCode: string;
  readonly amount: number;
  /** Prefilled from the buyer's own account. */
  readonly defaultPhone?: string | null;
  readonly onClose: () => void;
  readonly onSettled?: (payment: PaymentRow) => void;
}

export function PayDialog({
  visible,
  transactionId,
  animalCode,
  amount,
  defaultPhone,
  onClose,
  onSettled,
}: PayDialogProps) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const { data: config } = useMpesaConfig();
  const request = useRequestMpesa();
  const simulate = useSimulatePayment();

  const [phone, setPhone] = useState('');
  const [touched, setTouched] = useState(false);
  const [paymentId, setPaymentId] = useState<Uuid | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [waited, setWaited] = useState(0);

  const watched = useWatchPayment(paymentId ?? undefined);
  const payment = watched.data ?? null;

  useEffect(() => {
    if (!visible) return;
    setPhone(defaultPhone ?? '');
    setTouched(false);
    setPaymentId(null);
    setFailure(null);
    setWaited(0);
  }, [visible, defaultPhone]);

  /*
   * How long the prompt has been out.
   *
   * Safaricom reports a checkout as still processing until the customer acts
   * on it, so elapsed time is the only signal the screen has that nothing is
   * coming. It is what lets it stop claiming a payment is imminent.
   */
  useEffect(() => {
    if (paymentId === null) return;
    setWaited(0);
    const started = Date.now();
    const tick = setInterval(() => setWaited(Math.round((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(tick);
  }, [paymentId]);

  // Tell the caller once, when the payment stops being pending.
  useEffect(() => {
    if (payment === null || isPending(payment)) return;
    onSettled?.(payment);
  }, [payment, onSettled]);

  const digits = phone.replace(/[^0-9]/g, '');
  const validPhone =
    (digits.startsWith('254') && digits.length === 12) ||
    (digits.startsWith('0') && digits.length === 10) ||
    digits.length === 9;

  const waiting = paymentId !== null && (payment === null || isPending(payment));
  const settled = payment !== null && !isPending(payment);
  const paid = settled && payment.status === 'RELEASED';
  const busy = request.isPending || simulate.isPending || waiting;

  // Dismissing mid-PIN loses the buyer's route back to the answer.
  /*
   * Whether a payment may be settled by hand here.
   *
   * Reconciliation belongs wherever the gateway cannot confirm, which is the
   * same condition in either environment.
   */
  const allowManual = config !== null && config !== undefined;

  /*
   * Given up asking.
   *
   * A customer fishing their phone out of a pocket, reading the prompt and
   * typing a PIN needs the best part of a minute. Past that the spinner is
   * claiming something is still happening when nothing is, so the sheet says
   * so and offers the ways forward.
   */
  const gaveUp = waiting && waited >= (config?.environment === 'sandbox' ? 20 : 90);

  const dismissable = (!waiting || gaveUp) && !request.isPending && !simulate.isPending;



  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={dismissable ? onClose : undefined}
    >
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={styles.scrim} onPress={dismissable ? onClose : undefined} />

        <View style={styles.sheet}>
          <ScrollView keyboardShouldPersistTaps="handled" bounces={false}>
            <View style={styles.head}>
              <View style={[styles.iconWell, { backgroundColor: theme.colors.successTint }]}>
                <Ionicons name="phone-portrait" size={18} color={theme.colors.success} />
              </View>
              <View style={styles.headText}>
                <Text variant="h3">Pay by M-Pesa</Text>
                <Text variant="caption" color="muted">
                  {animalCode} · KSh {amount.toLocaleString()}
                </Text>
              </View>
            </View>

            {/* 1. Enter the number. */}
            {payment === null && paymentId === null && (
              <>
                <Input
                  label="M-Pesa number"
                  value={phone}
                  onChangeText={(next) => {
                    setPhone(next);
                    setTouched(true);
                  }}
                  keyboardType="phone-pad"
                  placeholder="07XX XXX XXX"
                  error={
                    touched && !validPhone ? 'Enter a Kenyan mobile number.' : undefined
                  }
                />
                <Text variant="caption" color="muted" style={styles.hint}>
                  You will get a prompt on this phone asking for your M-Pesa PIN.
                </Text>

                {failure !== null && (
                  <Text variant="caption" color="danger" style={styles.failure}>
                    {failure}
                  </Text>
                )}

                <View style={styles.actions}>
                  <Button
                    label="Cancel"
                    variant="ghost"
                    onPress={onClose}
                    disabled={busy}
                    style={styles.action}
                  />
                  <Button
                    label="Send prompt"
                    icon="send"
                    loading={request.isPending}
                    disabled={busy}
                    onPress={() => {
                      setTouched(true);
                      setFailure(null);
                      if (!validPhone || transactionId === null) return;
                      request.mutate(
                        { transactionId, phone },
                        {
                          onSuccess: (created) => setPaymentId(created.id),
                          onError: (error) => setFailure(describePaymentError(error)),
                        },
                      );
                    }}
                    style={styles.action}
                  />
                </View>

                {/*
                 * Manual settlement, offered when the prompt could not even be
                 * sent — an unreachable gateway is no reason a payment made in
                 * cash cannot be recorded.
                 */}
                {allowManual && failure !== null && (
                  <Button
                    label="Record payment received"
                    variant="secondary"
                    size="medium"
                    loading={simulate.isPending}
                    disabled={simulate.isPending || transactionId === null}
                    onPress={() => {
                      if (transactionId === null) return;
                      simulate.mutate(transactionId, {
                        onSuccess: (created) => setPaymentId(created.id),
                        onError: (error) => setFailure(describePaymentError(error)),
                      });
                    }}
                    style={styles.simulate}
                  />
                )}
              </>
            )}

            {/* 2. Waiting on the PIN. */}
            {waiting && (
              <View style={styles.waiting}>
                {gaveUp ? (
                  <Ionicons name="time-outline" size={28} color={theme.colors.textMuted} />
                ) : (
                  <ActivityIndicator color={theme.colors.actionPrimary} />
                )}

                <Text variant="bodyMedium" align="center" style={styles.waitingText}>
                  {gaveUp ? 'No response from M-Pesa' : 'Check your phone'}
                </Text>

                <Text variant="caption" color="muted" align="center">
                  {gaveUp
                    ? 'The request timed out before M-Pesa confirmed it. Check again, or record the payment if it was settled another way.'
                    : payment === null
                      ? 'Checking with M-Pesa.'
                      : describePayment(payment)}
                </Text>

                {!gaveUp && (
                  <Text variant="caption" color="muted" align="center" style={styles.waitingHint}>
                    Waiting {waited}s. This stays open until M-Pesa answers.
                  </Text>
                )}

                {gaveUp && (
                  <View style={styles.gaveUpActions}>
                    {/*
                      Manual settlement, offered only once the prompt has
                      plainly not been answered. Money reaches a seller by more
                      routes than an STK push -- cash at the boma, or a transfer
                      straight to their number -- and those need recording too.
                      The ledger marks them as recorded by hand rather than
                      confirmed by M-Pesa, so the two can always be told apart.
                    */}
                    {allowManual && (
                      <Button
                        label="Record payment received"
                        variant="secondary"
                        size="medium"
                        loading={simulate.isPending}
                        disabled={simulate.isPending || transactionId === null}
                        onPress={() => {
                          if (transactionId === null) return;
                          simulate.mutate(transactionId, {
                            onSuccess: (created) => setPaymentId(created.id),
                            onError: (error) => {
                              setPaymentId(null);
                              setFailure(describePaymentError(error));
                            },
                          });
                        }}
                      />
                    )}

                    <Button
                      label="Check again"
                      variant="ghost"
                      size="medium"
                      onPress={() => void watched.refetch()}
                      disabled={watched.isFetching}
                    />
                    <Button label="Close" variant="ghost" size="medium" onPress={onClose} />
                  </View>
                )}
              </View>
            )}

            {/* 3. The outcome. */}
            {settled && (
              <View style={styles.outcome}>
                <View
                  style={[
                    styles.outcomeIcon,
                    {
                      backgroundColor: paid
                        ? theme.colors.successTint
                        : theme.colors.dangerTint,
                    },
                  ]}
                >
                  <Ionicons
                    name={paid ? 'checkmark-circle' : 'close-circle'}
                    size={28}
                    color={paid ? theme.colors.success : theme.colors.danger}
                  />
                </View>
                <Text variant="h3" align="center">
                  {paid ? 'Payment received' : 'Not paid'}
                </Text>
                <Text variant="caption" color="muted" align="center" style={styles.outcomeText}>
                  {describePayment(payment)}
                </Text>

                <View style={styles.actions}>
                  {!paid && (
                    <Button
                      label="Try again"
                      variant="secondary"
                      onPress={() => {
                        setPaymentId(null);
                        setFailure(null);
                      }}
                      style={styles.action}
                    />
                  )}
                  <Button label="Done" onPress={onClose} style={styles.action} />
                </View>
              </View>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    fill: { flex: 1, justifyContent: 'flex-end' },
    scrim: { ...(StyleSheet.absoluteFill as object), backgroundColor: 'rgba(0,0,0,0.45)' },
    sheet: {
      backgroundColor: theme.colors.surface,
      borderTopLeftRadius: theme.radius.lg,
      borderTopRightRadius: theme.radius.lg,
      padding: theme.screenPadding,
      paddingBottom: theme.spacing.xl,
      maxHeight: '88%',
    },
    head: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md },
    iconWell: {
      width: 40,
      height: 40,
      borderRadius: theme.radius.lg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headText: { flex: 1 },
    hint: { marginTop: -theme.spacing.xs },
    failure: { marginTop: theme.spacing.sm },
    actions: { flexDirection: 'row', gap: theme.spacing.sm, marginTop: theme.spacing.lg },
    action: { flex: 1 },
    simulate: { marginTop: theme.spacing.sm },
    waiting: { alignItems: 'center', gap: theme.spacing.sm, paddingVertical: theme.spacing.xxl },
    gaveUpActions: { alignSelf: 'stretch', gap: theme.spacing.sm, marginTop: theme.spacing.lg },
    waitingText: { marginTop: theme.spacing.sm },
    waitingHint: { marginTop: theme.spacing.sm },
    outcome: { alignItems: 'center', paddingTop: theme.spacing.xl },
    outcomeIcon: {
      width: 56,
      height: 56,
      borderRadius: 28,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: theme.spacing.md,
    },
    outcomeText: { marginTop: theme.spacing.xs },
  });
