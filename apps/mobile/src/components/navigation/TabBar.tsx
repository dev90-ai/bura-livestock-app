/**
 * The bottom tab bar.
 *
 * Built on the headless `expo-router/ui` primitives rather than a stock tab
 * navigator, because the centre scan button is not a tab -- it is a raised
 * circular action that overlaps the bar, and it is the signature interaction of
 * the product (brief 16).
 *
 * The same component serves both roles; only the item list differs.
 */

import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Text } from '@/components/ui/Text';
import { Ionicons } from '@expo/vector-icons';
import type { Theme } from '@bura/core';
import type { Href } from 'expo-router';
import { TabList, TabTrigger } from 'expo-router/ui';
import * as Haptics from 'expo-haptics';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import type { Ref } from 'react';

export interface TabItem {
  /** Route name, matching the file in the group. */
  readonly name: string;
  readonly href: Href;
  readonly icon: keyof typeof Ionicons.glyphMap;
  readonly iconActive: keyof typeof Ionicons.glyphMap;
  readonly labelKey: string;
}

export interface TabBarProps {
  /** Exactly four items; the scan button is inserted between the second and third. */
  readonly items: readonly TabItem[];
  readonly scanHref: Href;
}

export function TabBar({ items, scanHref }: TabBarProps) {
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();

  const left = items.slice(0, 2);
  const right = items.slice(2);

  return (
    <View style={styles.wrapper}>
      <TabList asChild>
        <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
          {left.map((item) => (
            <TabTrigger key={item.name} name={item.name} href={item.href} asChild>
              <TabButton item={item} />
            </TabTrigger>
          ))}

          <TabTrigger name="scan" href={scanHref} asChild>
            <ScanButton />
          </TabTrigger>

          {right.map((item) => (
            <TabTrigger key={item.name} name={item.name} href={item.href} asChild>
              <TabButton item={item} />
            </TabTrigger>
          ))}
        </View>
      </TabList>
    </View>
  );
}

/**
 * Props injected by `TabTrigger asChild`. `isFocused` is supplied by the
 * router; everything else is standard Pressable plumbing.
 */
interface TriggerSlotProps {
  isFocused?: boolean;
  onPress?: (event: unknown) => void;
  onLongPress?: (event: unknown) => void;
  ref?: Ref<View>;
}

function TabButton({ item, isFocused = false, ref, ...rest }: TriggerSlotProps & { item: TabItem }) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();

  const label = t(item.labelKey);
  const color = isFocused ? theme.colors.actionPrimary : theme.colors.textMuted;

  return (
    <Pressable
      ref={ref}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel={label}
      style={styles.tab}
      {...rest}
    >
      <Ionicons name={isFocused ? item.iconActive : item.icon} size={24} color={color} />
      <Text
        variant="caption"
        numberOfLines={1}
        style={[styles.tabLabel, { color }]}
        // The icon is decorative here; the Pressable already carries the label.
        accessibilityElementsHidden
      >
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * The raised scan button.
 *
 * Sits in the centre, overlapping the bar, in primary green with the ochre
 * accent ring. Haptics fire on press because this button is used one-handed
 * while holding an animal, often without looking at the screen.
 */
function ScanButton({ isFocused = false, onPress, ref, ...rest }: TriggerSlotProps) {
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
    wrapper: {
      backgroundColor: theme.colors.surface,
    },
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
      // Lift the button above the bar so it reads as the primary action.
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
