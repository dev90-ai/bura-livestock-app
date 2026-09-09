/**
 * Log in.
 *
 * The identifier accepts either a phone number or an email, because phone is
 * the primary identifier here -- many farmers have no email address.
 *
 * Errors are generic on purpose: "Could not log you in" covers both "no such
 * account" and "wrong password", so the screen cannot be used to discover which
 * phone numbers are registered (brief 4).
 */

import { DEMO_CREDENTIALS } from '@/api/mock/seed';
import { AuthHeader } from '@/components/auth/AuthHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Text } from '@/components/ui/Text';
import { useLogin } from '@/features/auth/useAuth';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ApiError,
  UserRole,
  loginSchema,
  type LoginInput,
  type Theme,
} from '@bura/core';
import { useRouter } from 'expo-router';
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

export default function Login() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t } = useTranslation();
  const login = useLogin();

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: '', password: '' },
    mode: 'onBlur',
  });

  // The guard in the root layout moves the user once the session lands, so
  // there is nothing to navigate to here.
  const onSubmit = handleSubmit((values) => {
    login.mutate(values);
  });

  const failure = login.error;
  const failureKey = ApiError.is(failure) ? failure.i18nKey : 'error.UNKNOWN';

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
          title="Welcome back"
          subtitle="Log in with the phone number you registered."
          onBack={() => router.back()}
        />

        {failure !== null && (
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
            name="identifier"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Phone number or email"
                icon="call-outline"
                placeholder="0712 345 678"
                keyboardType="phone-pad"
                autoCapitalize="none"
                autoComplete="tel"
                textContentType="telephoneNumber"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.identifier?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="password"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label={t('auth.password')}
                icon="lock-closed-outline"
                placeholder="Your password"
                secure
                autoCapitalize="none"
                autoComplete="current-password"
                textContentType="password"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                onSubmitEditing={() => void onSubmit()}
                returnKeyType="go"
                error={errors.password?.message}
              />
            )}
          />

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/(auth)/forgot-password')}
            style={styles.forgot}
            hitSlop={8}
          >
            <Text variant="captionMedium" color="action">
              {t('auth.forgotPassword')}
            </Text>
          </Pressable>

          <Button
            label={t('auth.logIn')}
            onPress={() => void onSubmit()}
            loading={login.isPending}
          />
        </View>

        <DemoAccounts
          onPick={(phone, password) => {
            setValue('identifier', phone, { shouldValidate: true });
            setValue('password', password, { shouldValidate: true });
          }}
        />

        <View style={styles.footer}>
          <Text variant="body" color="secondary">
            New here?
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace('/(auth)/role-select')}
            hitSlop={8}
          >
            <Text variant="label" color="action">
              {t('auth.signUp')}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/**
 * Seeded accounts, tappable to fill the form.
 *
 * Present only while the mock adapter is active. Phase 17 deletes this
 * component along with the fixtures it reads.
 */
function DemoAccounts({
  onPick,
}: {
  onPick: (phone: string, password: string) => void;
}) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.demo}>
      <View style={styles.demoHeader}>
        <Ionicons name="construct-outline" size={15} color={theme.colors.accentText} />
        <Text variant="captionMedium" color="accent">
          Demo accounts
        </Text>
      </View>
      <Text variant="caption" color="secondary" style={styles.demoHint}>
        Tap one to fill the form. These are seeded fixtures; they disappear when the real
        backend lands.
      </Text>

      {DEMO_CREDENTIALS.map((account) => (
        <Pressable
          key={account.phone}
          accessibilityRole="button"
          accessibilityLabel={`Use the account of ${account.label}`}
          onPress={() => onPick(account.phone, account.password)}
          style={({ pressed }) => [styles.demoRow, pressed && styles.demoRowPressed]}
        >
          <View style={[styles.demoAvatar, { backgroundColor: roleTint(account.role, theme) }]}>
            <Ionicons
              name={roleIcon(account.role)}
              size={18}
              color={roleColor(account.role, theme)}
            />
          </View>

          <View style={styles.demoBody}>
            <View style={styles.demoNameRow}>
              <Text variant="label" numberOfLines={1}>
                {account.label}
              </Text>
              {!account.verified && (
                <View style={styles.demoBadge}>
                  <Text variant="caption" color="warning">
                    unverified
                  </Text>
                </View>
              )}
            </View>
            <Text variant="caption" color="secondary" numberOfLines={1}>
              {account.subtitle}
            </Text>
            <Text variant="caption" color="muted" numberOfLines={1} tabular>
              {account.phone} · {account.password}
            </Text>
          </View>

          <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
        </Pressable>
      ))}
    </View>
  );
}

function roleIcon(role: UserRole): keyof typeof Ionicons.glyphMap {
  switch (role) {
    case UserRole.FARMER:
      return 'leaf';
    case UserRole.BUYER:
      return 'business';
    case UserRole.ADMIN:
      return 'shield-checkmark';
  }
}

function roleColor(role: UserRole, theme: Theme): string {
  switch (role) {
    case UserRole.FARMER:
      return theme.colors.actionPrimary;
    case UserRole.BUYER:
      return theme.colors.processing;
    case UserRole.ADMIN:
      return theme.colors.accentText;
  }
}

function roleTint(role: UserRole, theme: Theme): string {
  switch (role) {
    case UserRole.FARMER:
      return theme.colors.actionPrimaryTint;
    case UserRole.BUYER:
      return theme.colors.processingTint;
    case UserRole.ADMIN:
      return theme.colors.accentTint;
  }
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
    forgot: {
      alignSelf: 'flex-end',
      marginTop: -theme.spacing.xs,
    },
    demo: {
      marginTop: theme.spacing.xxxl,
      padding: theme.spacing.lg,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surface,
    },
    demoHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    demoHint: {
      marginTop: theme.spacing.xs,
      marginBottom: theme.spacing.md,
    },
    demoRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
      paddingVertical: theme.spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border,
      minHeight: theme.minTouchTarget,
    },
    demoRowPressed: {
      backgroundColor: theme.colors.surfaceSelected,
    },
    demoAvatar: {
      width: 38,
      height: 38,
      borderRadius: theme.radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    demoBody: {
      flex: 1,
      gap: 1,
    },
    demoNameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    demoBadge: {
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 1,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.warningTint,
    },
    footer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.xxl,
    },
  });
