/**
 * Bottom tab bar pieces.
 *
 * IMPORTANT -- why these are exported as parts rather than one `<TabBar/>`:
 *
 * `Tabs` discovers its screens by walking its own children STATICALLY for a
 * `TabList`, which is then walked for `TabTrigger`s. It never renders the tree
 * to do this, so a custom component between `Tabs` and `TabList` hides the
 * triggers and the navigator throws "Couldn't find any screens".
 *
 * `TabList asChild` unwraps exactly one layer -- it reads
 * `children.props.children` off its single child element -- which is why
 * `TabBarSurface` may wrap the triggers and nothing else may. Guarded by
 * __tests__/tab-layouts.test.tsx.
 */

import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Text } from '@/components/ui/Text';
import { Ionicons } from '@expo/vector-icons';
import { RoleAccent, type ColorTokens, type Theme } from '@bura/core';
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

/** Props injected by `asChild`; Radix Slot merges these and forwards a ref. */
interface SlotProps {
  isFocused?: boolean;
  onPress?: (event: GestureResponderEvent) => void;
  onLongPress?: (event: GestureResponderEvent) => void;
  style?: StyleProp<ViewStyle>;
  ref?: Ref<View>;
}

/** Resolve a role's accent against the active theme. */
export function accentColor(accent: RoleAccent, colors: ColorTokens): string {
  switch (accent) {
    case RoleAccent.PRIMARY:
      return colors.actionPrimary;
    case RoleAccent.ACCENT:
      return colors.accentText;
    case RoleAccent.INFO:
      return colors.info;
    case RoleAccent.EARTH:
      return colors.processing;
    case RoleAccent.DEEP:
      return colors.brandSurfaceDeep;
  }
}

export function accentTint(accent: RoleAccent, colors: ColorTokens): string {
  switch (accent) {
    case RoleAccent.PRIMARY:
      return colors.actionPrimaryTint;
    case RoleAccent.ACCENT:
      return colors.accentTint;
    case RoleAccent.INFO:
      return colors.infoTint;
    case RoleAccent.EARTH:
      return colors.processingTint;
    case RoleAccent.DEEP:
      return colors.actionPrimaryTint;
  }
}

/* ------------------------------------------------------------------ *
 * The bar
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
      // Injected style FIRST so ours wins. `TabList` merges its own
      // `flexDirection: 'row'` onto this element via Slot; letting that land
      // last would override the layout below.
      style={[style, styles.bar, { paddingBottom: Math.max(insets.bottom, 6) }]}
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
  icon: string;
  iconActive: string;
  labelKey: string;
  accent?: RoleAccent;
}

export function TabButton({
  icon,
  iconActive,
  labelKey,
  accent = RoleAccent.PRIMARY,
  isFocused = false,
  style,
  ref,
  ...rest
}: TabButtonProps) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();

  const label = t(labelKey);
  const active = accentColor(accent, theme.colors);
  const color = isFocused ? active : theme.colors.textMuted;

  return (
    <Pressable
      ref={ref}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel={label}
      // Injected style FIRST: `TabTrigger` merges `flexDirection: 'row'` onto
      // this Pressable, which would otherwise put the label beside the icon
      // and overflow the bar.
      style={[style, styles.tab]}
      {...rest}
    >
      {/* A soft pill behind the active icon reads as modern and, unlike a
          top-edge indicator, survives the rounded corners of tall screens. */}
      <View
        style={[
          styles.iconWell,
          isFocused && { backgroundColor: accentTint(accent, theme.colors) },
        ]}
      >
        <Ionicons
          name={(isFocused ? iconActive : icon) as keyof typeof Ionicons.glyphMap}
          size={20}
          color={color}
        />
      </View>
      <Text variant="micro" numberOfLines={1} style={{ color }}>
        {label}
      </Text>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ *
 * The raised scan action
 * ------------------------------------------------------------------ */

/**
 * Used only by the trader and veterinary shells, where scanning a tag beside
 * the animal is the core act. Haptics fire because it is pressed one-handed,
 * often without looking.
 */
export function ScanButton({
  isFocused = false,
  onPress,
  style,
  ref,
  accent = RoleAccent.PRIMARY,
  ...rest
}: SlotProps & { accent?: RoleAccent }) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();

  const label = t('nav.scan');
  const base = accentColor(accent, theme.colors);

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
          style,
          styles.scanButton,
          { backgroundColor: base, opacity: pressed ? 0.85 : 1 },
        ]}
        {...rest}
      >
        <Ionicons name="qr-code" size={22} color={theme.colors.textOnAction} />
      </Pressable>
      <Text variant="micro" numberOfLines={1} style={{ color: base }}>
        {label}
      </Text>
    </View>
  );
}

const SCAN_BUTTON_SIZE = 46;

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    bar: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      backgroundColor: theme.colors.surface,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border,
      paddingTop: theme.spacing.xs,
      paddingHorizontal: theme.spacing.xs,
    },
    tab: {
      // `flexDirection` MUST be explicit. TabTrigger merges its own
      // `flexDirection: 'row'` onto this element, and a style object that
      // simply omits the property does not override it -- the merged value
      // wins and the label lands beside the icon instead of under it.
      flexDirection: 'column',
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 1,
      minHeight: theme.minTouchTarget,
      paddingBottom: 2,
    },
    iconWell: {
      width: 46,
      height: 26,
      borderRadius: theme.radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 1,
    },
    scanSlot: {
      flexDirection: 'column',
      flex: 1,
      alignItems: 'center',
      justifyContent: 'flex-end',
      minHeight: theme.minTouchTarget,
      paddingBottom: 2,
      gap: 1,
    },
    scanButton: {
      width: SCAN_BUTTON_SIZE,
      height: SCAN_BUTTON_SIZE,
      borderRadius: SCAN_BUTTON_SIZE / 2,
      alignItems: 'center',
      justifyContent: 'center',
      // Lifted, but far less than before -- it should read as the primary
      // action, not as a separate floating object.
      marginTop: -18,
      borderWidth: 3,
      borderColor: theme.colors.surface,
      ...theme.elevation.card,
    },
  });
