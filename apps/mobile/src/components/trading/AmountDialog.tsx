/**
 * A modal that asks for an amount of money, and optionally a note.
 *
 * Used for making an offer and for countering one. Both are the same act from
 * the interface's point of view -- name a price, say why -- and giving them one
 * component means the validation and the keyboard behaviour cannot drift apart
 * between the two screens.
 *
 * The amount is held as a string while being typed. Parsing on every keystroke
 * would fight the user: "1" parsed to 1 and reformatted turns typing 10,000
 * into a struggle.
 */

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Text } from '@/components/ui/Text';
import { useThemedStyles } from '@/theme/ThemeProvider';
import type { Theme } from '@bura/core';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

export interface AmountDialogProps {
  readonly visible: boolean;
  readonly title: string;
  readonly description?: string;
  /** Shown under the field, e.g. the asking price to bid against. */
  readonly reference?: string;
  readonly confirmLabel: string;
  readonly initialAmount?: number | null;
  readonly busy?: boolean;
  readonly error?: string | null;
  readonly onCancel: () => void;
  readonly onConfirm: (amount: number, message: string | null) => void;
}

export function AmountDialog({
  visible,
  title,
  description,
  reference,
  confirmLabel,
  initialAmount,
  busy = false,
  error,
  onCancel,
  onConfirm,
}: AmountDialogProps) {
  const styles = useThemedStyles(createStyles);

  const [amount, setAmount] = useState('');
  const [message, setMessage] = useState('');
  const [touched, setTouched] = useState(false);

  // Reset each time it opens, so a cancelled offer does not prefill the next.
  useEffect(() => {
    if (!visible) return;
    setAmount(initialAmount != null ? String(initialAmount) : '');
    setMessage('');
    setTouched(false);
  }, [visible, initialAmount]);

  const parsed = Number.parseFloat(amount.replace(/[^0-9.]/g, ''));
  const valid = Number.isFinite(parsed) && parsed > 0;
  const showError = touched && !valid;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Tapping the scrim dismisses, which is what every other sheet in the
            app does and what a thumb reaches for first. */}
        <Pressable style={styles.scrim} onPress={busy ? undefined : onCancel} />

        <View style={styles.sheet}>
          <ScrollView keyboardShouldPersistTaps="handled" bounces={false}>
            <Text variant="h3">{title}</Text>
            {description !== undefined ? (
              <Text variant="body" color="muted" style={styles.description}>
                {description}
              </Text>
            ) : null}

            <Input
              label="Amount (KSh)"
              value={amount}
              onChangeText={(next) => {
                setAmount(next);
                setTouched(true);
              }}
              keyboardType="numeric"
              placeholder="e.g. 45000"
              autoFocus
              error={showError ? 'Enter an amount greater than zero.' : undefined}
            />

            {reference !== undefined ? (
              <Text variant="caption" color="muted" style={styles.reference}>
                {reference}
              </Text>
            ) : null}

            <Input
              label="Message (optional)"
              value={message}
              onChangeText={setMessage}
              placeholder="e.g. Collecting on Friday"
              multiline
            />

            {error != null && error !== '' ? (
              <Text variant="caption" color="danger" style={styles.error}>
                {error}
              </Text>
            ) : null}

            <View style={styles.actions}>
              <Button
                label="Cancel"
                variant="ghost"
                onPress={onCancel}
                disabled={busy}
                style={styles.action}
              />
              <Button
                label={confirmLabel}
                onPress={() => {
                  setTouched(true);
                  if (!valid) return;
                  onConfirm(parsed, message.trim() === '' ? null : message.trim());
                }}
                loading={busy}
                disabled={busy}
                style={styles.action}
              />
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    fill: { flex: 1, justifyContent: 'flex-end' },
    scrim: { ...StyleSheet.absoluteFill as object, backgroundColor: 'rgba(0,0,0,0.45)' },
    sheet: {
      backgroundColor: theme.colors.surface,
      borderTopLeftRadius: theme.radius.lg,
      borderTopRightRadius: theme.radius.lg,
      padding: theme.screenPadding,
      paddingBottom: theme.spacing.xl,
      maxHeight: '85%',
    },
    description: { marginTop: theme.spacing.xs, marginBottom: theme.spacing.md },
    reference: { marginTop: -theme.spacing.xs, marginBottom: theme.spacing.md },
    error: { marginTop: theme.spacing.sm },
    actions: { flexDirection: 'row', gap: theme.spacing.sm, marginTop: theme.spacing.lg },
    action: { flex: 1 },
  });
