/**
 * Screen container.
 *
 * Applies the themed background, safe-area insets and the standard 20px screen
 * padding in one place, so no screen re-derives them and they stay consistent.
 */

import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { Theme } from '@bura/core';
import {
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ReactNode } from 'react';

export interface ScreenProps {
  children: ReactNode;
  /** Wrap content in a ScrollView. Off for screens owning their own list. */
  scroll?: boolean;
  /** Remove horizontal padding for full-bleed lists and headers. */
  bleed?: boolean;
  /** Respect the bottom inset. Off when a tab bar already covers it. */
  edgeToEdgeBottom?: boolean;
  /** Use the brand green ground, e.g. the auth screens. */
  brand?: boolean;
  refreshControl?: React.ComponentProps<typeof ScrollView>['refreshControl'];
  contentContainerStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
}

export function Screen({
  children,
  scroll = false,
  bleed = false,
  edgeToEdgeBottom = false,
  brand = false,
  refreshControl,
  contentContainerStyle,
  style,
}: ScreenProps) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();

  const background = brand ? theme.colors.brandSurface : theme.colors.background;
  const bottomPadding = edgeToEdgeBottom ? 0 : insets.bottom;

  if (scroll) {
    return (
      <ScrollView
        style={[styles.root, { backgroundColor: background }, style]}
        contentContainerStyle={[
          !bleed && styles.padded,
          { paddingBottom: bottomPadding + theme.spacing.xxxl },
          contentContainerStyle,
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={refreshControl}
      >
        {children}
      </ScrollView>
    );
  }

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: background, paddingBottom: bottomPadding },
        !bleed && styles.padded,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    root: {
      flex: 1,
    },
    padded: {
      paddingHorizontal: theme.screenPadding,
    },
  });
