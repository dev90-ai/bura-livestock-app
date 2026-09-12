/**
 * OTP verification.
 *
 * Six boxed digits backed by one hidden input — the boxes are presentation, so
 * paste, autofill and the SMS keyboard suggestion all still work, which six
 * separate inputs would break.
 *
 * On success the session lands and the guard in the root layout moves the user
 * into their shell; this screen never navigates on its own.
 */

import { MOCK_OTP } from '@/api/mock/seed';
import { isMockBackend } from '@/config/env';
import { AuthHeader } from '@/components/auth/AuthHeader';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { useResendOtp, useVerifyOtp } from '@/features/auth/useAuth';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import { ApiError, otpSchema, type Theme } from '@bura/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

const OTP_LENGTH = 6;
const RESEND_SECONDS = 30;

export default function Verify() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ challengeId?: string; sentTo?: string }>();

  const challengeId = params.challengeId ?? '';
  const sentTo = params.sentTo ?? '';

  const [code, setCode] = useState('');
  const [countdown, setCountdown] = useState(RESEND_SECONDS);
  const inputRef = useRef<TextInput>(null);

  const verify = useVerifyOtp();
  const resend = useResendOtp();

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  // Submit as soon as the sixth digit lands, rather than making the user reach
  // for a button they can already see is redundant.
  useEffect(() => {
    if (code.length === OTP_LENGTH && !verify.isPending) {
      const parsed = otpSchema.safeParse(code);
      if (parsed.success && challengeId !== '') {
        verify.mutate({ challengeId, code: parsed.data });
      }
    }
    // `verify` is intentionally excluded: including the mutation object would
    // re-fire this on every status change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, challengeId]);

  const failure = verify.error;
  const failureKey = ApiError.is(failure) ? failure.i18nKey : 'error.UNKNOWN';

  return (
    <View style={styles.root}>
      <View style={styles.content}>
        <AuthHeader
          title={t('auth.otpTitle')}
          subtitle={t('auth.otpBody', { target: sentTo })}
          onBack={() => router.back()}
          step={3}
          totalSteps={3}
        />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Enter the verification code"
          onPress={() => inputRef.current?.focus()}
          style={styles.boxes}
        >
          {Array.from({ length: OTP_LENGTH }, (_, index) => {
            const digit = code[index] ?? '';
            const active = index === code.length;
            return (
              <View
                key={index}
                style={[
                  styles.box,
                  {
                    borderColor:
                      failure !== null
                        ? theme.colors.danger
                        : active
                          ? theme.colors.actionPrimary
                          : theme.colors.border,
                    borderWidth: active || failure !== null ? 2 : 1.5,
                  },
                ]}
              >
                <Text variant="numericLarge" tabular>
                  {digit}
                </Text>
              </View>
            );
          })}
        </Pressable>

        {/* The real input. Off-screen rather than hidden, so it stays focusable. */}
        <TextInput
          ref={inputRef}
          value={code}
          onChangeText={(next) => setCode(next.replace(/\D/g, '').slice(0, OTP_LENGTH))}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          maxLength={OTP_LENGTH}
          autoFocus
          style={styles.hiddenInput}
          accessibilityElementsHidden
        />

        {failure !== null && (
          <View style={styles.error}>
            <Ionicons name="alert-circle" size={16} color={theme.colors.dangerText} />
            <Text variant="caption" color="danger" style={styles.errorText}>
              {t(`${failureKey}.body`, { defaultValue: t('error.UNKNOWN.body') })}
            </Text>
          </View>
        )}

        <View style={styles.resend}>
          {countdown > 0 ? (
            <Text variant="caption" color="muted">
              {t('auth.otpResendIn', { seconds: countdown })}
            </Text>
          ) : (
            <Pressable
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => {
                if (challengeId !== '') resend.mutate(challengeId);
                setCountdown(RESEND_SECONDS);
                setCode('');
              }}
            >
              <Text variant="captionMedium" color="action">
                {t('auth.otpResend')}
              </Text>
            </Pressable>
          )}
        </View>

        <Button
          label={t('common.confirm')}
          loading={verify.isPending}
          disabled={code.length < OTP_LENGTH}
          onPress={() => {
            if (challengeId !== '') verify.mutate({ challengeId, code });
          }}
        />

        {/* Only while the seeded data is serving the app. Against a real
            backend this note is false, and telling a user a code that does not
            work is worse than telling them nothing. */}
        {isMockBackend && (
          <View style={styles.demoNote}>
            <Ionicons name="construct-outline" size={15} color={theme.colors.accentText} />
            <Text variant="caption" color="secondary" style={styles.demoText}>
              No SMS is sent while the mock backend is active. Use code{' '}
              <Text variant="captionMedium" color="accent" tabular>
                {MOCK_OTP}
              </Text>
              .
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    content: {
      flex: 1,
      paddingHorizontal: theme.screenPadding,
    },
    boxes: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
      marginBottom: theme.spacing.xl,
    },
    box: {
      flex: 1,
      aspectRatio: 0.82,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    hiddenInput: {
      position: 'absolute',
      opacity: 0,
      height: 1,
      width: 1,
    },
    error: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      marginBottom: theme.spacing.lg,
    },
    errorText: {
      flex: 1,
    },
    resend: {
      alignItems: 'center',
      minHeight: theme.minTouchTarget,
      justifyContent: 'center',
      marginBottom: theme.spacing.lg,
    },
    demoNote: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.xxl,
      padding: theme.spacing.md,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: theme.colors.border,
    },
    demoText: {
      flex: 1,
    },
  });
