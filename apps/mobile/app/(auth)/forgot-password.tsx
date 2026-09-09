/**
 * Password reset request.
 *
 * Always reports success, whether or not the account exists. Telling the user
 * "no such account" here would turn this screen into an oracle for discovering
 * which phone numbers are registered (brief 4).
 */

import { AuthHeader } from '@/components/auth/AuthHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Text } from '@/components/ui/Text';
import { useRequestPasswordReset } from '@/features/auth/useAuth';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { requestResetSchema, type RequestResetInput, type Theme } from '@bura/core';
import { useRouter } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

export default function ForgotPassword() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const { t } = useTranslation();
  const request = useRequestPasswordReset();

  const {
    control,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<RequestResetInput>({
    resolver: zodResolver(requestResetSchema),
    defaultValues: { identifier: '' },
    mode: 'onBlur',
  });

  const onSubmit = handleSubmit((values) => {
    request.mutate(values.identifier);
  });

  if (request.isSuccess) {
    return (
      <View style={styles.root}>
        <ScrollView contentContainerStyle={styles.content}>
          <AuthHeader title="Check your phone" onBack={() => router.back()} />
          <View style={styles.confirmation}>
            <View style={styles.confirmIcon}>
              <Ionicons name="mail-open-outline" size={28} color={theme.colors.success} />
            </View>
            <Text variant="body" color="secondary">
              If an account exists for{' '}
              <Text variant="bodyMedium">{getValues('identifier')}</Text>, we have sent it a
              6-digit reset code.
            </Text>
            <Text variant="caption" color="muted" style={styles.confirmHint}>
              The code expires in 10 minutes. Password reset is completed in phase 2 of the
              build; the request path is live now.
            </Text>
          </View>
          <Button
            label="Back to log in"
            variant="secondary"
            onPress={() => router.replace('/(auth)/login')}
          />
        </ScrollView>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <AuthHeader
          title="Reset your password"
          subtitle="Enter the phone number or email on your account and we will send a code."
          onBack={() => router.back()}
        />

        <View style={styles.form}>
          <Controller
            control={control}
            name="identifier"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Phone number or email"
                icon="call-outline"
                placeholder="0712 345 678"
                keyboardType="phone-pad"
                autoCapitalize="none"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.identifier?.message}
              />
            )}
          />

          <Button
            label="Send reset code"
            onPress={() => void onSubmit()}
            loading={request.isPending}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    content: {
      paddingHorizontal: theme.screenPadding,
      paddingBottom: theme.spacing.xxxl,
    },
    form: {
      gap: theme.spacing.xl,
    },
    confirmation: {
      gap: theme.spacing.md,
      marginBottom: theme.spacing.xxl,
    },
    confirmIcon: {
      width: 64,
      height: 64,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.successTint,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: theme.spacing.sm,
    },
    confirmHint: {
      marginTop: theme.spacing.sm,
    },
  });
