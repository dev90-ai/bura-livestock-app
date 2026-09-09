/**
 * Dashboard stat tile.
 *
 * Value first and large, label beneath and quiet — a dashboard is scanned, not
 * read, so the number has to win. Tiles are tappable when they lead somewhere,
 * which most should: a count with nowhere to go is trivia.
 */

import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Text } from './Text';
import { Ionicons } from '@expo/vector-icons';
import type { Theme } from '@bura/core';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

export type StatTone = 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'earth';

export interface StatCardProps {
  label: string;
  value: string | number;
  icon?: keyof typeof Ionicons.glyphMap;
  tone?: StatTone;
  /** Small delta or context line under the label, e.g. "+3 this week". */
  hint?: string;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

export function StatCard({
  label,
  value,
  icon,
  tone = 'default',
  hint,
  onPress,
  style,
}: StatCardProps) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const accent = toneColor(tone, theme);
  const body = (
    <>
      <View style={styles.top}>
        {icon !== undefined && (
          <View style={[styles.iconWell, { backgroundColor: toneTint(tone, theme) }]}>
            <Ionicons name={icon} size={14} color={accent} />
          </View>
        )}
        {onPress !== undefined && (
          <Ionicons name="chevron-forward" size={14} color={theme.colors.textMuted} />
        )}
      </View>

      <Text variant="numericLarge" tabular style={{ color: accent }}>
        {value}
      </Text>
      <Text variant="caption" color="secondary" numberOfLines={2}>
        {label}
      </Text>
      {hint !== undefined && (
        <Text variant="caption" color="muted" numberOfLines={1}>
          {hint}
        </Text>
      )}
    </>
  );

  if (onPress === undefined) {
    return <View style={[styles.card, style]}>{body}</View>;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed, style]}
    >
      {body}
    </Pressable>
  );
}

function toneColor(tone: StatTone, theme: Theme): string {
  switch (tone) {
    case 'primary':
      return theme.colors.actionPrimary;
    case 'success':
      return theme.colors.success;
    case 'warning':
      return theme.colors.warningText;
    case 'danger':
      return theme.colors.danger;
    case 'info':
      return theme.colors.info;
    case 'earth':
      return theme.colors.processing;
    case 'default':
      return theme.colors.textPrimary;
  }
}

function toneTint(tone: StatTone, theme: Theme): string {
  switch (tone) {
    case 'primary':
      return theme.colors.actionPrimaryTint;
    case 'success':
      return theme.colors.successTint;
    case 'warning':
      return theme.colors.warningTint;
    case 'danger':
      return theme.colors.dangerTint;
    case 'info':
      return theme.colors.infoTint;
    case 'earth':
      return theme.colors.processingTint;
    case 'default':
      return theme.colors.surfaceSelected;
  }
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    card: {
      // Two per row inside a 12px-gapped container.
      flexGrow: 1,
      flexBasis: '47%',
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border,
      padding: theme.spacing.md,
      gap: 1,
    },
    pressed: {
      backgroundColor: theme.colors.surfaceSelected,
    },
    top: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: theme.spacing.xs,
    },
    iconWell: {
      width: 24,
      height: 24,
      borderRadius: theme.radius.sm,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
