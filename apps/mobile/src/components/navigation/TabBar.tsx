/**
 * Bottom tab bar pieces.
 *
 * Built on the headless `expo-router/ui` primitives rather than a stock tab
 * navigator, because the centre scan button is not a tab -- it is a raised
 * circular action overlapping the bar, and it is the signature interaction of
 * the product (brief 16).
 *
 * IMPORTANT -- why this is exported as parts rather than one `<TabBar/>`:
 *
 * `Tabs` discovers its screens by walking its own children for a `TabList`, and
 * `TabList` walks *its* children for `TabTrigger`s. That walk inspects React
 * elements statically; it does not render them. So a custom component sitting
 * between `Tabs` and `TabList` hides the triggers entirely, and the navigator
 * throws "Couldn't find any screens for the navigator".
 *
 * `TabList asChild` unwraps exactly one layer -- it reads `children.props.children`
 * off its single child element -- which is why `TabBarSurface` may wrap the
 * triggers but nothing else may.
 *
 * The layout must therefore read:
 *
 *   <Tabs>
 *     <TabSlot />
 *     <TabList asChild>
 *       <TabBarSurface>
 *         <TabTrigger name="..." href="..." asChild><TabButton .../></TabTrigger>
 *       </TabBarSurface>
 *     </TabList>
 *   </Tabs>
 */

import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Text } from '@/components/ui/Text';
import { Ionicons } from '@expo/vector-icons';
import type { Theme } from '@bura/core';
import * as Haptics from 'expo-haptics';
import type { ReactNode, Ref } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  View,
  type GestureResponderEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

/**
 * Props injected by `asChild`. Radix's Slot merges these onto the child and
 * forwards a ref, so every part below accepts and spreads them.
 */
interface SlotProps {
  isFocused?: boolean;
  onPress?: (event: GestureResponderEvent) => void;
  onLongPress?: (event: GestureResponderEvent) => void;
  style?: StyleProp<ViewStyle>;
  ref?: Ref<View>;
}

/* ------------------------------------------------------------------ *
 * The bar itself
 * ------------------------------------------------------------------ */

export function TabBarSurface({
  children,
  style,
  ref,
  ...rest
}: SlotProps & { children?: ReactNode }) {
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();

  return (
    <View
      ref={ref}
      style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }, style]}
      {...rest}
    >
      {children}
    </View>
  );
}

/* ------------------------------------------------------------------ *
 * An ordinary tab
 * ------------------------------------------------------------------ */

export interface TabButtonProps extends SlotProps {
  icon: keyof typeof Ionicons.glyphMap;
  iconActive: keyof typeof Ionicons.glyphMap;
  /** i18n key for the label beneath the icon. */
  labelKey: string;
}

export function TabButton({
  icon,
  iconActive,
  labelKey,
  isFocused = false,
  style,
  ref,
  ...rest
}: TabButtonProps) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();

  const label = t(labelKey);
  const color = isFocused ? theme.colors.actionPrimary : theme.colors.textMuted;

  return (
    <Pressable
      ref={ref}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel={label}
      style={[styles.tab, style]}
      {...rest}
    >
      <Ionicons name={isFocused ? iconActive : icon} size={24} color={color} />
      <Text variant="caption" numberOfLines={1} style={[styles.tabLabel, { color }]}>
        {label}
      </Text>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ *
 * The raised scan action
 * ------------------------------------------------------------------ */

/**
 * Sits in the centre, overlapping the bar, in primary green with an ochre ring
 * when active. Haptics fire on press because this is used one-handed while
 * holding an animal, often without looking at the screen.
 */
export function ScanButton({
  isFocused = false,
  onPress,
  style,
  ref,
  ...rest
}: SlotProps) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();

  const label = t('nav.scan');

  return (
    <View style={styles.scanSlot}>
      <Pressable
        ref={ref}
        accessibilityRole="button"
        accessibilityState={{ selected: isFocused }}
        accessibilityLabel={label}
        onPress={(event) => {
          if (Platform.OS !== 'web') {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          }
          onPress?.(event);
        }}
        style={({ pressed }) => [
          styles.scanButton,
          {
            backgroundColor: pressed
              ? theme.colors.actionPrimaryPressed
              : theme.colors.actionPrimary,
            borderColor: isFocused ? theme.colors.accent : 'transparent',
          },
          style,
        ]}
        {...rest}
      >
        <Ionicons name="qr-code" size={28} color={theme.colors.textOnAction} />
      </Pressable>
      <Text variant="caption" numberOfLines={1} style={styles.scanLabel}>
        {label}
      </Text>
    </View>
  );
}

const SCAN_BUTTON_SIZE = 60;

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    bar: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-around',
      backgroundColor: theme.colors.surface,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border,
      paddingTop: theme.spacing.sm,
      paddingHorizontal: theme.spacing.xs,
    },
    tab: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 2,
      minHeight: theme.minTouchTarget,
      paddingVertical: theme.spacing.xs,
    },
    tabLabel: {
      fontSize: 11,
      lineHeight: 14,
    },
    scanSlot: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'flex-end',
      minHeight: theme.minTouchTarget,
    },
    scanButton: {
      width: SCAN_BUTTON_SIZE,
      height: SCAN_BUTTON_SIZE,
      borderRadius: SCAN_BUTTON_SIZE / 2,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 3,
      // Lift above the bar so it reads as the primary action.
      marginTop: -(SCAN_BUTTON_SIZE / 2) - theme.spacing.xs,
      ...theme.elevation.floating,
    },
    scanLabel: {
      fontSize: 11,
      lineHeight: 14,
      marginTop: 2,
      color: theme.colors.actionPrimary,
    },
  });
