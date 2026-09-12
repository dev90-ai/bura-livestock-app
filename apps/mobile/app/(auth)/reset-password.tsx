/**
 * Complete a password reset.
 *
 * The code and the new password are collected on one screen rather than two.
 * Verifying a recovery code issues a short-lived session, and that session is
 * what authorises the password change — so splitting the steps would mean
 * holding an authenticated session open while the user thinks of a password,
 * which is a worse position to be in than asking for both at once.
 *
 * The code is deliberately not validated for existence before the password is
 * typed: telling someone their code is right before they commit to anything
 * gives an attacker a free oracle for guessing codes.
 */

import { AuthHeader } from '@/components/auth/AuthHeader';
import { PasswordMeter } from '@/components/auth/PasswordMeter';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Text } from '@/components/ui/Text';
import { useConfirmPasswordReset } from '@/features/auth/useAuth';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ApiError,
  confirmResetSchema,
  type ConfirmResetInput,
  type Theme,
} from '@bura/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

export default function ResetPassword() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const { t } = useTranslation();

  const params = useLocalSearchParams<{ email?: string }>();
  const email = params.email ?? '';

  const confirm = useConfirmPasswordReset();

  const {
    control,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<ConfirmResetInput>({
    resolver: zodResolver(confirmResetSchema),
    defaultValues: { code: '', password: '', confirmPassword: '' },
    mode: 'onBlur',
  });

  const password = watch('password');

  const onSubmit = handleSubmit((values) => {
    confirm.mutate({
      challengeId: email,
      code: values.code,
      newPassword: values.password,
    });
  });

  if (confirm.isSuccess) {
    return (
      <View style={styles.root}>
        <ScrollView contentContainerStyle={styles.content}>
          <AuthHeader title="Password changed" />
          <View style={styles.confirmation}>
            <View style={styles.confirmIcon}>
              <Ionicons
                name="checkmark-circle-outline"
                size={30}
                color={theme.colors.success}
              />
            </View>
            <Text variant="body" color="secondary">
              Your password has been updated. Log in with your new password.
            </Text>
          </View>
          <Button label="Go to log in" onPress={() => router.replace('/(auth)/login')} />
        </ScrollView>
      </View>
    );
  }

  const failure = confirm.error;
  const failureKey = ApiError.is(failure) ? failure.i18nKey : 'error.UNKNOWN';

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <AuthHeader
          title="Choose a new password"
          subtitle={
            email === ''
              ? 'Enter the code we emailed you.'
              : `Enter the code we sent to ${email}.`
          }
          onBack={() => router.back()}
        />

        {failure != null && (
          <View style={styles.banner}>
            <Ionicons name="alert-circle" size={18} color={theme.colors.dangerText} />
            <View style={styles.bannerText}>
              <Text variant="captionMedium" color="danger">
                {t(`${failureKey}.title`, { defaultValue: 'That did not work' })}
              </Text>
              <Text variant="caption" color="secondary">
                {t(`${failureKey}.body`, {
                  defaultValue: 'Check the code and try again.',
                })}
              </Text>
            </View>
          </View>
        )}

        <View style={styles.form}>
          <Controller
            control={control}
            name="code"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="6-digit code"
                icon="keypad-outline"
                placeholder="123456"
                keyboardType="number-pad"
                maxLength={6}
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.code?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="password"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="New password"
                icon="lock-closed-outline"
                placeholder="At least 8 characters"
                secure
                autoCapitalize="none"
                autoComplete="new-password"
                textContentType="newPassword"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.password?.message}
              />
            )}
          />

          <PasswordMeter password={password ?? ''} />

          <Controller
            control={control}
            name="confirmPassword"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Confirm new password"
                icon="lock-closed-outline"
                placeholder="Type it again"
                secure
                autoCapitalize="none"
                autoComplete="new-password"
                textContentType="newPassword"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                onSubmitEditing={() => void onSubmit()}
                returnKeyType="go"
                error={errors.confirmPassword?.message}
              />
            )}
          />

          <Button
            label="Change password"
            onPress={() => void onSubmit()}
            loading={confirm.isPending}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.colors.background },
    content: {
      paddingHorizontal: theme.screenPadding,
      paddingBottom: theme.spacing.xxxl,
    },
    form: { gap: theme.spacing.xl },
    banner: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.dangerTint,
      marginBottom: theme.spacing.lg,
    },
    bannerText: { flex: 1, gap: 2 },
    confirmation: {
      gap: theme.spacing.md,
      marginBottom: theme.spacing.xxl,
      alignItems: 'flex-start',
    },
    confirmIcon: {
      width: 64,
      height: 64,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.successTint,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
