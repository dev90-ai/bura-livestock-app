/**
 * Card surface.
 *
 * Restrained elevation, 12px radius, hierarchy from spacing and weight rather
 * than a border on everything (brief 16).
 */

import { useThemedStyles } from '@/theme/ThemeProvider';
import type { Theme } from '@bura/core';
import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import type { ReactNode } from 'react';

export interface CardProps {
  children: ReactNode;
  /** Makes the whole card a single tap target with a press state. */
  onPress?: () => void;
  /** Remove internal padding when the card holds a full-bleed image. */
  bleed?: boolean;
  /** Flat cards sit inside an already-elevated surface, e.g. a bottom sheet. */
  flat?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export function Card({
  children,
  onPress,
  bleed = false,
  flat = false,
  accessibilityLabel,
  style,
}: CardProps) {
  const styles = useThemedStyles(createStyles);
  const base = [styles.card, flat ? styles.flat : styles.elevated, !bleed && styles.padded, style];

  if (onPress === undefined) {
    return <View style={base}>{children}</View>;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [...base, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    card: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radius.lg,
      overflow: 'hidden',
    },
    padded: {
      padding: theme.spacing.lg,
    },
    elevated: theme.elevation.card,
    flat: {
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    pressed: {
      backgroundColor: theme.colors.surfaceSelected,
    },
  });
