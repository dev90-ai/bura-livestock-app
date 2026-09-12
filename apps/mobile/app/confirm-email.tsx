/**
 * Confirm an email address.
 *
 * Registration is by phone, so an email is attached to the account afterwards
 * and stays unconfirmed until its owner proves they can read the inbox. This
 * screen is that proof, and it is what makes password reset possible — reset
 * looks an account up by its confirmed address and finds nothing otherwise.
 *
 * Reached from the profile rather than forced after sign-up. Someone
 * registering at a livestock market should not be blocked at the door waiting
 * for an email; they can finish this when it suits them, and the profile keeps
 * asking until they do.
 *
 * Lives at the root because the tab navigator only registers screens declared
 * as triggers — a route nested inside a role group but absent from its tab list
 * is unreachable, and all five roles need this one.
 */

import { AuthHeader } from '@/components/auth/AuthHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Text } from '@/components/ui/Text';
import { useConfirmEmail, useResendEmailConfirmation } from '@/features/auth/useAuth';
import { useProfile } from '@/stores/session';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import { ApiError, otpSchema, type Theme } from '@bura/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

export default function ConfirmEmail() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const { t } = useTranslation();

  const profile = useProfile();
  const params = useLocalSearchParams<{ email?: string }>();
  const email = (params.email ?? profile?.email ?? '').toLowerCase();

  const [code, setCode] = useState('');
  const confirm = useConfirmEmail();
  const resend = useResendEmailConfirmation();

  const valid = otpSchema.safeParse(code).success;

  if (confirm.isSuccess) {
    return (
      <View style={styles.root}>
        <ScrollView contentContainerStyle={styles.content}>
          <AuthHeader title="Email confirmed" />
          <View style={styles.done}>
            <View style={styles.doneIcon}>
              <Ionicons
                name="checkmark-circle-outline"
                size={30}
                color={theme.colors.success}
              />
            </View>
            <Text variant="body" color="secondary">
              <Text variant="bodyMedium">{email}</Text> is confirmed. If you ever forget your
              password, we can send a reset code to this address.
            </Text>
          </View>
          <Button label="Done" onPress={() => router.back()} />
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
          title="Confirm your email"
          subtitle={
            email === ''
              ? 'Enter the 6-digit code we emailed you.'
              : `Enter the 6-digit code we sent to ${email}.`
          }
          onBack={() => router.back()}
        />

        <View style={styles.why}>
          <Ionicons name="information-circle-outline" size={16} color={theme.colors.infoText} />
          <Text variant="caption" color="secondary" style={styles.whyText}>
            Confirming proves the address is yours. Until you do, we cannot send you a
            password reset code.
          </Text>
        </View>

        {failure != null && (
          <View style={styles.banner}>
            <Ionicons name="alert-circle" size={18} color={theme.colors.dangerText} />
            <View style={styles.bannerText}>
              <Text variant="captionMedium" color="danger">
                {t(`${failureKey}.title`, { defaultValue: 'That code did not work' })}
              </Text>
              <Text variant="caption" color="secondary">
                {t(`${failureKey}.body`, {
                  defaultValue: 'Check the code and try again, or send a new one.',
                })}
              </Text>
            </View>
          </View>
        )}

        <View style={styles.form}>
          <Input
            label="6-digit code"
            icon="keypad-outline"
            placeholder="123456"
            keyboardType="number-pad"
            maxLength={6}
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            value={code}
            onChangeText={setCode}
          />

          <Button
            label="Confirm email"
            onPress={() => confirm.mutate({ email, code })}
            loading={confirm.isPending}
            disabled={!valid}
          />

          <Pressable
            accessibilityRole="button"
            onPress={() => resend.mutate(email)}
            disabled={resend.isPending || email === ''}
            hitSlop={8}
            style={styles.resend}
          >
            <Text variant="captionMedium" color={resend.isSuccess ? 'secondary' : 'action'}>
              {resend.isSuccess ? 'A new code is on its way' : 'Send a new code'}
            </Text>
          </Pressable>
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
    form: { gap: theme.spacing.lg },
    why: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.infoTint,
      marginBottom: theme.spacing.lg,
    },
    whyText: { flex: 1 },
    banner: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.dangerTint,
      marginBottom: theme.spacing.lg,
    },
    bannerText: { flex: 1, gap: 2 },
    resend: { alignSelf: 'center', paddingVertical: theme.spacing.sm },
    done: {
      gap: theme.spacing.md,
      marginBottom: theme.spacing.xxl,
      alignItems: 'flex-start',
    },
    doneIcon: {
      width: 64,
      height: 64,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.successTint,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
