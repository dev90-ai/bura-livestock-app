/**
 * Sign-up form.
 *
 * Fields adapt to the role chosen on the previous screen: buyers must supply an
 * email, farmers may skip it. Validation runs on blur and reports beneath the
 * field — never in a modal alert (brief 4).
 *
 * The role travels as a route param and is submitted with the form. On the real
 * backend a database trigger writes it to `profiles.role` at user creation, and
 * it is never trusted from the client again.
 */

import { AuthHeader } from '@/components/auth/AuthHeader';
import { PasswordMeter } from '@/components/auth/PasswordMeter';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Text } from '@/components/ui/Text';
import { useSignUp } from '@/features/auth/useAuth';
import { currentLanguage } from '@/i18n';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ApiError,
  UserRole,
  roleSpec,
  signUpRoleSchema,
  signUpSchema,
  type SignUpInput,
  type Theme,
} from '@bura/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function SignUp() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ role?: string }>();

  // Validate the route param rather than trusting it: a hand-crafted deep link
  // could otherwise carry ADMIN through to the form.
  const parsedRole = signUpRoleSchema.safeParse(params.role);
  const role = parsedRole.success ? parsedRole.data : UserRole.FARMER;
  const spec = roleSpec(role);

  const signUp = useSignUp();

  const {
    control,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    mode: 'onBlur',
    defaultValues: {
      role,
      fullName: '',
      phone: '',
      email: '',
      password: '',
      confirmPassword: '',
      preferredLanguage: currentLanguage(),
      acceptedTerms: false,
    },
  });

  const password = watch('password');
  const accepted = watch('acceptedTerms');

  const onSubmit = handleSubmit((values) => {
    signUp.mutate(
      {
        role: values.role,
        fullName: values.fullName,
        phone: values.phone,
        email: values.email === '' ? null : (values.email ?? null),
        password: values.password,
        preferredLanguage: values.preferredLanguage,
        acceptedTermsAt: new Date().toISOString(),
      },
      {
        onSuccess: (result) => {
          // A session means the account is already usable: the hook has signed
          // the user in and the guard in the root layout is taking them to
          // their role. Pushing the code screen here would put a dead end in
          // front of someone who is already through.
          if (result.session != null) return;

          router.push({
            pathname: '/(auth)/verify',
            params: { challengeId: result.otpChallengeId, sentTo: result.otpSentTo },
          });
        },
      },
    );
  });

  const failure = signUp.error;
  const failureKey = ApiError.is(failure) ? failure.i18nKey : 'error.UNKNOWN';
  const fieldErrors = ApiError.is(failure) ? failure.fields : undefined;

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <AuthHeader
          title="Create your account"
          subtitle={`Registering as a ${t(spec.titleKey).toLowerCase()}.`}
          onBack={() => router.back()}
          step={2}
          totalSteps={3}
        />

        {failure !== null && fieldErrors === undefined && (
          <View style={styles.banner}>
            <Ionicons name="alert-circle" size={18} color={theme.colors.dangerText} />
            <View style={styles.bannerText}>
              <Text variant="captionMedium" color="danger">
                {t(`${failureKey}.title`, { defaultValue: t('error.UNKNOWN.title') })}
              </Text>
              <Text variant="caption" color="secondary">
                {t(`${failureKey}.body`, { defaultValue: t('error.UNKNOWN.body') })}
              </Text>
            </View>
          </View>
        )}

        <View style={styles.form}>
          <Controller
            control={control}
            name="fullName"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label={t('auth.fullName')}
                icon="person-outline"
                placeholder="Halima Abdi"
                autoCapitalize="words"
                autoComplete="name"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.fullName?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="phone"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label={t('auth.phone')}
                icon="call-outline"
                placeholder="0712 345 678"
                keyboardType="phone-pad"
                autoComplete="tel"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                hint="We send a 6-digit code to confirm this number."
                error={errors.phone?.message ?? fieldErrors?.['phone']}
              />
            )}
          />

          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label={role === UserRole.FARMER ? t('auth.emailOptional') : t('auth.email')}
                icon="mail-outline"
                placeholder="you@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                value={value ?? ''}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.email?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="password"
            render={({ field: { onChange, onBlur, value } }) => (
              <View>
                <Input
                  label={t('auth.password')}
                  icon="lock-closed-outline"
                  placeholder="Choose a password"
                  secure
                  autoCapitalize="none"
                  autoComplete="new-password"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.password?.message}
                />
                <PasswordMeter password={value} />
              </View>
            )}
          />

          <Controller
            control={control}
            name="confirmPassword"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label={t('auth.confirmPassword')}
                icon="lock-closed-outline"
                placeholder="Type it again"
                secure
                autoCapitalize="none"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.confirmPassword?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="acceptedTerms"
            render={({ field: { onChange } }) => (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: accepted === true }}
                accessibilityLabel={t('auth.acceptTerms')}
                onPress={() => onChange(!accepted)}
                style={styles.termsRow}
              >
                <View
                  style={[
                    styles.checkbox,
                    accepted === true
                      ? {
                          backgroundColor: theme.colors.actionPrimary,
                          borderColor: theme.colors.actionPrimary,
                        }
                      : { borderColor: theme.colors.borderStrong },
                  ]}
                >
                  {accepted === true && (
                    <Ionicons name="checkmark" size={14} color={theme.colors.textOnAction} />
                  )}
                </View>
                <Text variant="body" color="secondary" style={styles.termsText}>
                  {t('auth.acceptTerms')}
                </Text>
              </Pressable>
            )}
          />
          {errors.acceptedTerms !== undefined && (
            <Text variant="caption" color="danger">
              {errors.acceptedTerms.message}
            </Text>
          )}

          <Button
            label={t('common.continue')}
            onPress={() => void onSubmit()}
            loading={signUp.isPending}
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
    },
    banner: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.dangerTint,
      marginBottom: theme.spacing.lg,
    },
    bannerText: {
      flex: 1,
      gap: 2,
    },
    form: {
      gap: theme.spacing.lg,
    },
    termsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
      minHeight: theme.minTouchTarget,
    },
    checkbox: {
      width: 24,
      height: 24,
      borderRadius: theme.radius.sm,
      borderWidth: 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    termsText: {
      flex: 1,
    },
  });
