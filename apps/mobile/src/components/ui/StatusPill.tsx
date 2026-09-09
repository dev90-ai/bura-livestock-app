/**
 * Status badge: colour + icon + word, never colour alone.
 *
 * Brief 5 is explicit about this, and the reason is practical rather than
 * decorative -- a farmer checking a herd at midday in Tana River is looking at
 * a washed-out screen in full sun, and a colour-blind user never had the cue at
 * all. The icon and the label carry the meaning; the colour only reinforces it.
 */

import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Text } from './Text';
import { Ionicons } from '@expo/vector-icons';
import { resolveTone, type StatusPresentation, type Theme } from '@bura/core';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';

export interface StatusPillProps {
  presentation: StatusPresentation;
  size?: 'small' | 'medium';
  /** Outline style, for use on an already-tinted surface. */
  outline?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function StatusPill({
  presentation,
  size = 'medium',
  outline = false,
  style,
}: StatusPillProps) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();

  const tone = resolveTone(presentation.tone, theme.colors);
  const label = t(presentation.labelKey);
  const iconSize = size === 'small' ? 13 : 15;

  return (
    <View
      // One label for the whole pill: a screen reader should say "Verified",
      // not "icon, Verified".
      accessible
      accessibilityRole="text"
      accessibilityLabel={label}
      style={[
        styles.pill,
        size === 'small' && styles.small,
        {
          backgroundColor: outline ? 'transparent' : tone.background,
          borderColor: tone.border,
          borderWidth: outline ? 1 : 0,
        },
        style,
      ]}
    >
      <Ionicons
        name={presentation.icon as keyof typeof Ionicons.glyphMap}
        size={iconSize}
        color={tone.foreground}
      />
      <Text
        variant={size === 'small' ? 'caption' : 'captionMedium'}
        style={{ color: tone.foreground }}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: theme.spacing.xs,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs + 1,
      borderRadius: theme.radius.pill,
    },
    small: {
      paddingHorizontal: theme.spacing.sm - 1,
      paddingVertical: 2,
    },
  });
