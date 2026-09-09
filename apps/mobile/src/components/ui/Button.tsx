/**
 * The button primitive.
 *
 * One primary action per screen (brief 4). `variant="primary"` is therefore
 * deliberately loud; anything secondary should not compete with it.
 *
 * Every button meets the 48px minimum target and exposes a busy state, because
 * on a 2G connection in Bura the gap between tap and response is long enough
 * that an unstyled button gets tapped three times.
 */

import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Text } from './Text';
import { Ionicons } from '@expo/vector-icons';
import type { Theme } from '@bura/core';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'processing';
export type ButtonSize = 'medium' | 'large';

export interface ButtonProps extends Omit<PressableProps, 'style' | 'children'> {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Ionicons glyph rendered before the label. */
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  label,
  variant = 'primary',
  size = 'large',
  icon,
  loading = false,
  fullWidth = true,
  disabled,
  style,
  ...rest
}: ButtonProps) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  // A busy button is disabled, but must keep announcing itself as busy rather
  // than simply going quiet for screen-reader users.
  const isDisabled = disabled === true || loading;

  // Crucially, a LOADING button keeps its variant colours. Dropping it to the
  // pale disabled fill with a muted spinner made it look broken rather than
  // busy -- the spinner all but vanished against the background.
  const palette = resolveVariant(variant, theme, disabled === true && !loading);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      accessibilityLabel={label}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        size === 'medium' && styles.medium,
        fullWidth && styles.fullWidth,
        {
          backgroundColor: pressed ? palette.pressedBackground : palette.background,
          borderColor: palette.border,
          borderWidth: palette.border === 'transparent' ? 0 : 1.5,
        },
        style,
      ]}
      {...rest}
    >
      <View style={styles.content}>
        {loading ? (
          <ActivityIndicator size="small" color={palette.foreground} />
        ) : (
          icon !== undefined && <Ionicons name={icon} size={18} color={palette.foreground} />
        )}
        {/* The label stays put while loading. Replacing it with a bare spinner
            leaves an unlabelled block that reads as a broken button, and the
            width jump is its own small jolt. */}
        <Text variant="label" style={{ color: palette.foreground }} numberOfLines={1}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

interface VariantPalette {
  background: string;
  pressedBackground: string;
  foreground: string;
  border: string;
}

function resolveVariant(
  variant: ButtonVariant,
  theme: Theme,
  disabled: boolean,
): VariantPalette {
  const { colors } = theme;

  if (disabled) {
    // Disabled keeps the variant's shape but drops its urgency, so the layout
    // does not shift when a form becomes valid.
    const isFilled = variant === 'primary' || variant === 'danger' || variant === 'processing';
    return {
      background: isFilled ? colors.actionPrimaryDisabled : 'transparent',
      pressedBackground: isFilled ? colors.actionPrimaryDisabled : 'transparent',
      foreground: colors.textMuted,
      border: isFilled ? 'transparent' : colors.border,
    };
  }

  switch (variant) {
    case 'primary':
      return {
        background: colors.actionPrimary,
        pressedBackground: colors.actionPrimaryPressed,
        foreground: colors.textOnAction,
        border: 'transparent',
      };
    case 'secondary':
      return {
        background: 'transparent',
        pressedBackground: colors.actionPrimaryTint,
        foreground: colors.actionPrimary,
        border: colors.actionPrimary,
      };
    case 'ghost':
      return {
        background: 'transparent',
        pressedBackground: colors.surfaceSelected,
        foreground: colors.actionPrimary,
        border: 'transparent',
      };
    case 'danger':
      return {
        background: colors.danger,
        pressedBackground: colors.dangerText,
        foreground: colors.textOnAction,
        border: 'transparent',
      };
    case 'processing':
      return {
        background: colors.processing,
        pressedBackground: colors.processingDeep,
        foreground: colors.textOnAction,
        border: 'transparent',
      };
  }
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    base: {
      minHeight: theme.minTouchTarget + 4,
      borderRadius: theme.radius.lg,
      paddingHorizontal: theme.spacing.xl,
      alignItems: 'center',
      justifyContent: 'center',
    },
    medium: {
      minHeight: theme.minTouchTarget,
      paddingHorizontal: theme.spacing.lg,
    },
    fullWidth: {
      alignSelf: 'stretch',
    },
    content: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.sm,
    },
  });
