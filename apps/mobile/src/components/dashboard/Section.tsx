/**
 * Dashboard building blocks: section headers, quick actions and the activity
 * feed. Kept together because they are only ever used to compose a dashboard,
 * and splitting three ~30-line components across three files would obscure
 * rather than clarify.
 */

import { accentColor, accentTint } from '@/components/navigation/TabBar';
import { Text } from '@/components/ui/Text';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import type { RoleAccent, Theme } from '@bura/core';
import { Pressable, StyleSheet, View } from 'react-native';

/* ------------------------------------------------------------------ *
 * Section header
 * ------------------------------------------------------------------ */

export function SectionHeader({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.sectionHeader}>
      <Text variant="h3">{title}</Text>
      {actionLabel !== undefined && onAction !== undefined && (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={8}>
          <Text variant="captionMedium" color="action">
            {actionLabel}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

/* ------------------------------------------------------------------ *
 * Quick actions
 * ------------------------------------------------------------------ */

export interface QuickActionSpec {
  readonly key: string;
  readonly label: string;
  readonly icon: keyof typeof Ionicons.glyphMap;
  readonly onPress: () => void;
  /** Renders filled in the role accent rather than outlined. */
  readonly primary?: boolean;
}

export function QuickActions({
  actions,
  accent,
}: {
  actions: readonly QuickActionSpec[];
  accent: RoleAccent;
}) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const color = accentColor(accent, theme.colors);
  const tint = accentTint(accent, theme.colors);

  return (
    <View style={styles.actionRow}>
      {actions.map((action) => (
        <Pressable
          key={action.key}
          accessibilityRole="button"
          accessibilityLabel={action.label}
          onPress={action.onPress}
          style={({ pressed }) => [
            styles.action,
            action.primary === true
              ? { backgroundColor: color }
              : { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border },
            pressed && { opacity: 0.85 },
          ]}
        >
          <View
            style={[
              styles.actionIcon,
              { backgroundColor: action.primary === true ? 'rgba(255,255,255,0.18)' : tint },
            ]}
          >
            <Ionicons
              name={action.icon}
              size={16}
              color={action.primary === true ? theme.colors.textOnAction : color}
            />
          </View>
          <Text
            variant="captionMedium"
            numberOfLines={1}
            style={{
              color: action.primary === true ? theme.colors.textOnAction : theme.colors.textPrimary,
            }}
          >
            {action.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

/* ------------------------------------------------------------------ *
 * Activity feed
 * ------------------------------------------------------------------ */

export interface ActivityItem {
  readonly id: string;
  readonly icon: keyof typeof Ionicons.glyphMap;
  readonly title: string;
  readonly meta: string;
  readonly tone?: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'earth';
  readonly onPress?: () => void;
}

export function ActivityFeed({ items }: { items: readonly ActivityItem[] }) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const toneColor = (tone: ActivityItem['tone']): string => {
    switch (tone) {
      case 'success':
        return theme.colors.success;
      case 'warning':
        return theme.colors.warningText;
      case 'danger':
        return theme.colors.danger;
      case 'info':
        return theme.colors.info;
      case 'earth':
        return theme.colors.processing;
      default:
        return theme.colors.textSecondary;
    }
  };

  return (
    <View style={styles.feed}>
      {items.map((item, index) => (
        <Pressable
          key={item.id}
          accessibilityRole={item.onPress === undefined ? 'text' : 'button'}
          accessibilityLabel={`${item.title}. ${item.meta}`}
          onPress={item.onPress}
          disabled={item.onPress === undefined}
          style={({ pressed }) => [
            styles.feedRow,
            index > 0 && styles.feedDivider,
            pressed && item.onPress !== undefined && { backgroundColor: theme.colors.surfaceSelected },
          ]}
        >
          <View style={styles.feedIcon}>
            <Ionicons name={item.icon} size={15} color={toneColor(item.tone)} />
          </View>
          <View style={styles.feedText}>
            <Text variant="bodyMedium" numberOfLines={2}>
              {item.title}
            </Text>
            <Text variant="caption" color="muted" numberOfLines={1}>
              {item.meta}
            </Text>
          </View>
          {item.onPress !== undefined && (
            <Ionicons name="chevron-forward" size={14} color={theme.colors.textMuted} />
          )}
        </Pressable>
      ))}
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: theme.spacing.sm,
      minHeight: 24,
    },
    actionRow: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    action: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      paddingVertical: theme.spacing.sm + 2,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radius.lg,
      minHeight: theme.minTouchTarget,
    },
    actionIcon: {
      width: 26,
      height: 26,
      borderRadius: theme.radius.sm,
      alignItems: 'center',
      justifyContent: 'center',
    },
    feed: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border,
      overflow: 'hidden',
    },
    feedRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm + 2,
      minHeight: theme.minTouchTarget,
    },
    feedDivider: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border,
    },
    feedIcon: {
      width: 28,
      height: 28,
      borderRadius: theme.radius.sm,
      backgroundColor: theme.colors.background,
      alignItems: 'center',
      justifyContent: 'center',
    },
    feedText: { flex: 1, gap: 1 },
  });
