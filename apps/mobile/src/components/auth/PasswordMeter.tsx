/**
 * Live password strength meter (brief 4).
 *
 * Advisory only — `passwordSchema` decides what is actually accepted. This
 * nudges toward a better password rather than gating on the score, and it never
 * blocks submission on its own.
 *
 * Strength is announced as text as well as colour, so the meter means something
 * to a screen-reader user and in direct sunlight.
 */

import { Text } from '@/components/ui/Text';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { PasswordStrength, scorePassword, type Theme } from '@bura/core';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

const SEGMENTS = 4;

const FILLED_SEGMENTS: Readonly<Record<PasswordStrength, number>> = {
  WEAK: 1,
  FAIR: 2,
  GOOD: 3,
  STRONG: 4,
};

const LABEL_KEY: Readonly<Record<PasswordStrength, string>> = {
  WEAK: 'auth.passwordHintWeak',
  FAIR: 'auth.passwordHintFair',
  GOOD: 'auth.passwordHintGood',
  STRONG: 'auth.passwordHintStrong',
};

export function PasswordMeter({ password }: { password: string }) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();

  if (password.length === 0) {
    return (
      <Text variant="caption" color="muted" style={styles.rules}>
        {t('auth.passwordRules')}
      </Text>
    );
  }

  const strength = scorePassword(password);
  const filled = FILLED_SEGMENTS[strength];

  const color =
    strength === PasswordStrength.WEAK
      ? theme.colors.danger
      : strength === PasswordStrength.FAIR
        ? theme.colors.warning
        : theme.colors.success;

  const textColor =
    strength === PasswordStrength.WEAK
      ? 'danger'
      : strength === PasswordStrength.FAIR
        ? 'warning'
        : 'success';

  return (
    <View style={styles.container} accessible accessibilityLabel={t(LABEL_KEY[strength])}>
      <View style={styles.track}>
        {Array.from({ length: SEGMENTS }, (_, index) => (
          <View
            key={index}
            style={[
              styles.segment,
              { backgroundColor: index < filled ? color : theme.colors.border },
            ]}
          />
        ))}
      </View>
      <Text variant="caption" color={textColor}>
        {t(LABEL_KEY[strength])}
      </Text>
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      marginTop: theme.spacing.sm,
      gap: theme.spacing.xs,
    },
    track: {
      flexDirection: 'row',
      gap: theme.spacing.xs,
    },
    segment: {
      flex: 1,
      height: 4,
      borderRadius: theme.radius.pill,
    },
    rules: {
      marginTop: theme.spacing.sm,
    },
  });
