/**
 * The only text primitive.
 *
 * Screens never set `fontSize` or `fontFamily` directly -- they name a
 * typography token. That keeps the scale honest and makes the 15px body floor
 * (brief 5) enforceable rather than aspirational.
 */

import { useTheme } from '@/theme/ThemeProvider';
import type { ColorTokens, TypographyToken } from '@bura/core';
import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';

/** Colour roles text may take. Named, so no component picks a raw hex. */
export type TextColor =
  | 'primary'
  | 'secondary'
  | 'muted'
  | 'onAction'
  | 'onBrand'
  | 'action'
  | 'accent'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'processing';

const COLOR_ROLE: Readonly<Record<TextColor, keyof ColorTokens>> = {
  primary: 'textPrimary',
  secondary: 'textSecondary',
  muted: 'textMuted',
  onAction: 'textOnAction',
  onBrand: 'textOnBrand',
  action: 'actionPrimary',
  accent: 'accentText',
  success: 'success',
  warning: 'warningText',
  danger: 'dangerText',
  info: 'infoText',
  processing: 'processing',
};

export interface TextProps extends RNTextProps {
  variant?: TypographyToken;
  color?: TextColor;
  align?: TextStyle['textAlign'];
  /** Render digits in tabular figures so numeric columns align. */
  tabular?: boolean;
  children?: React.ReactNode;
}

export function Text({
  variant = 'body',
  color = 'primary',
  align,
  tabular = false,
  style,
  children,
  ...rest
}: TextProps) {
  const theme = useTheme();
  const token = theme.typography[variant];

  return (
    <RNText
      // Cap OS font scaling. Beyond ~1.4x the dense livestock cards reflow into
      // something unusable; below it, larger type is exactly what this audience
      // needs, so scaling is allowed rather than disabled outright.
      maxFontSizeMultiplier={1.4}
      style={[
        {
          fontFamily: token.fontFamily,
          fontSize: token.fontSize,
          lineHeight: token.lineHeight,
          letterSpacing: token.letterSpacing,
          color: theme.colors[COLOR_ROLE[color]],
        },
        align !== undefined && { textAlign: align },
        tabular && { fontVariant: ['tabular-nums' as const] },
        style,
      ]}
      {...rest}
    >
      {children}
    </RNText>
  );
}
