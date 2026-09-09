/**
 * Shared header for the auth flow.
 *
 * Back button, title and one line of subtitle, with an optional step counter.
 * Kept in one place so every auth screen has the same rhythm and the same
 * 48px back target.
 */

import { Text } from '@/components/ui/Text';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import type { Theme } from '@bura/core';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export interface AuthHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  /** One-based position in a multi-step flow. */
  step?: number;
  totalSteps?: number;
}

export function AuthHeader({
  title,
  subtitle,
  onBack,
  step,
  totalSteps,
}: AuthHeaderProps) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();

  const showProgress = step !== undefined && totalSteps !== undefined;

  return (
    <View style={{ paddingTop: insets.top + theme.spacing.sm }}>
      {onBack !== undefined && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={onBack}
          hitSlop={8}
          style={styles.back}
        >
          <Ionicons name="arrow-back" size={22} color={theme.colors.textPrimary} />
        </Pressable>
      )}

      {showProgress && (
        <View
          style={styles.progressTrack}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: totalSteps, now: step }}
          accessibilityLabel={`Step ${step} of ${totalSteps}`}
        >
          <View style={[styles.progressFill, { flex: step }]} />
          <View style={{ flex: Math.max(totalSteps - step, 0) }} />
        </View>
      )}

      <Text variant="h1" style={styles.title}>
        {title}
      </Text>

      {subtitle !== undefined && (
        <Text variant="body" color="secondary" style={styles.subtitle}>
          {subtitle}
        </Text>
      )}
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    back: {
      width: theme.minTouchTarget,
      height: theme.minTouchTarget,
      marginLeft: -theme.spacing.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    progressTrack: {
      flexDirection: 'row',
      height: 4,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.border,
      overflow: 'hidden',
      marginTop: theme.spacing.sm,
      marginBottom: theme.spacing.xl,
    },
    progressFill: {
      backgroundColor: theme.colors.actionPrimary,
      borderRadius: theme.radius.pill,
    },
    title: {
      marginTop: theme.spacing.lg,
    },
    subtitle: {
      marginTop: theme.spacing.sm,
      marginBottom: theme.spacing.xxl,
    },
  });
