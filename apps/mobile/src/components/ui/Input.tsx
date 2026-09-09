/**
 * Text input.
 *
 * Brief 4: floating labels, 48px minimum target, inline validation on blur, and
 * errors beneath the field -- never a modal alert. The error text is wired to
 * the input with `accessibilityLabel` so a screen reader announces the problem
 * with the field rather than as an orphaned line of text.
 */

import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Text } from './Text';
import { Ionicons } from '@expo/vector-icons';
import type { Theme } from '@bura/core';
import { forwardRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

export interface InputProps extends Omit<TextInputProps, 'style'> {
  label: string;
  error?: string | undefined;
  hint?: string;
  /** Ionicons glyph shown at the leading edge. */
  icon?: keyof typeof Ionicons.glyphMap;
  /** Adds a show/hide toggle and starts obscured. */
  secure?: boolean;
  /** Fixed prefix rendered inside the field, e.g. `+254`. */
  prefix?: string;
  containerStyle?: StyleProp<ViewStyle>;
}

export const Input = forwardRef<TextInput, InputProps>(function Input(
  {
    label,
    error,
    hint,
    icon,
    secure = false,
    prefix,
    containerStyle,
    onFocus,
    onBlur,
    ...rest
  },
  ref,
) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);

  const borderColor = error !== undefined
    ? theme.colors.danger
    : focused
      ? theme.colors.actionPrimary
      : theme.colors.border;

  return (
    <View style={containerStyle}>
      <Text variant="captionMedium" color={error !== undefined ? 'danger' : 'secondary'}>
        {label}
      </Text>

      <View style={[styles.field, { borderColor }]}>
        {icon !== undefined && (
          <Ionicons
            name={icon}
            size={20}
            color={focused ? theme.colors.actionPrimary : theme.colors.textMuted}
          />
        )}

        {prefix !== undefined && (
          <Text variant="bodyMedium" color="secondary">
            {prefix}
          </Text>
        )}

        <TextInput
          ref={ref}
          style={styles.input}
          placeholderTextColor={theme.colors.textMuted}
          secureTextEntry={secure && !revealed}
          accessibilityLabel={error === undefined ? label : `${label}. ${error}`}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          {...rest}
        />

        {secure && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'Hide password' : 'Show password'}
            hitSlop={12}
            onPress={() => setRevealed((value) => !value)}
          >
            <Ionicons
              name={revealed ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color={theme.colors.textMuted}
            />
          </Pressable>
        )}
      </View>

      {error !== undefined ? (
        <View style={styles.messageRow}>
          <Ionicons name="alert-circle" size={13} color={theme.colors.dangerText} />
          <Text variant="caption" color="danger" style={styles.messageText}>
            {error}
          </Text>
        </View>
      ) : hint !== undefined ? (
        <Text variant="caption" color="muted" style={styles.hint}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
});

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    field: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      minHeight: theme.minTouchTarget + 4,
      marginTop: theme.spacing.xs,
      paddingHorizontal: theme.spacing.lg,
      borderRadius: theme.radius.lg,
      borderWidth: 1.5,
      backgroundColor: theme.colors.surface,
    },
    input: {
      flex: 1,
      paddingVertical: theme.spacing.md,
      fontFamily: theme.typography.body.fontFamily,
      fontSize: theme.typography.body.fontSize,
      color: theme.colors.textPrimary,
    },
    messageRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      marginTop: theme.spacing.xs,
    },
    messageText: {
      flex: 1,
    },
    hint: {
      marginTop: theme.spacing.xs,
    },
  });
