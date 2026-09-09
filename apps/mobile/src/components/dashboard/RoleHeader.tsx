/**
 * Dashboard header, shared by all five role homes.
 *
 * Greeting, name, role chip, and a notification bell with an unread count.
 * The role's own accent tints the chip, so the header states who you are
 * signed in as without spelling it out in a sentence.
 *
 * Deliberately compact: a coloured band that eats a third of the screen looks
 * impressive in a screenshot and wastes space every day after that.
 */

import { accentColor } from '@/components/navigation/TabBar';
import { Text } from '@/components/ui/Text';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import type { RoleAccent, Theme } from '@bura/core';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export interface RoleHeaderProps {
  name: string;
  roleLabel: string;
  accent: RoleAccent;
  subtitle?: string;
  unreadCount?: number;
  onPressNotifications?: () => void;
  onPressProfile?: () => void;
}

/** Time-of-day greeting. Kenya is UTC+3 and the device clock is local. */
function greeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function RoleHeader({
  name,
  roleLabel,
  accent,
  subtitle,
  unreadCount = 0,
  onPressNotifications,
  onPressProfile,
}: RoleHeaderProps) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();

  const color = accentColor(accent, theme.colors);
  const firstName = name.split(' ')[0] ?? name;
  const initials = name
    .split(' ')
    .slice(0, 2)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase();

  return (
    <View style={[styles.header, { paddingTop: insets.top + theme.spacing.sm }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Your profile"
        onPress={onPressProfile}
        style={[styles.avatar, { backgroundColor: color }]}
      >
        <Text variant="captionMedium" style={{ color: theme.colors.textOnAction }}>
          {initials}
        </Text>
      </Pressable>

      <View style={styles.text}>
        <Text variant="caption" color="muted" numberOfLines={1}>
          {greeting(new Date().getHours())}
        </Text>
        <Text variant="h2" numberOfLines={1}>
          {firstName}
        </Text>
        <Text variant="caption" color="secondary" numberOfLines={1}>
          {subtitle ?? roleLabel}
        </Text>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'
        }
        onPress={onPressNotifications}
        hitSlop={8}
        style={styles.bell}
      >
        <Ionicons name="notifications-outline" size={20} color={theme.colors.textSecondary} />
        {unreadCount > 0 && (
          <View style={[styles.badge, { backgroundColor: theme.colors.danger }]}>
            <Text variant="micro" style={{ color: theme.colors.textOnAction }} tabular>
              {unreadCount > 9 ? '9+' : unreadCount}
            </Text>
          </View>
        )}
      </Pressable>
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
      paddingHorizontal: theme.screenPadding,
      paddingBottom: theme.spacing.md,
      backgroundColor: theme.colors.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border,
    },
    avatar: {
      width: 38,
      height: 38,
      borderRadius: theme.radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    text: { flex: 1 },
    bell: {
      width: theme.minTouchTarget,
      height: theme.minTouchTarget,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badge: {
      position: 'absolute',
      top: 6,
      right: 6,
      minWidth: 15,
      height: 15,
      borderRadius: theme.radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 3,
      borderWidth: 1.5,
      borderColor: theme.colors.surface,
    },
  });
