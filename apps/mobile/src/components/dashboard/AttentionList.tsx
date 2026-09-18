/**
 * "Needs your attention" — the work waiting on this person, as a list of ways in.
 *
 * A dashboard of counts tells you something is wrong without telling you what
 * to do about it. Every row here is a job with a number and a destination, and
 * the block disappears entirely when there is nothing outstanding rather than
 * sitting there reading "0".
 *
 * Callers pass items with a count of zero freely; filtering happens here so no
 * screen has to assemble a conditional array.
 */

import { Text } from '@/components/ui/Text';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import type { Theme } from '@bura/core';
import { Pressable, StyleSheet, View } from 'react-native';

export type AttentionTone = 'warning' | 'danger' | 'info' | 'success';

export interface AttentionItem {
  readonly key: string;
  readonly label: string;
  readonly count: number;
  readonly icon: keyof typeof Ionicons.glyphMap;
  readonly tone?: AttentionTone;
  readonly onPress: () => void;
}

export interface AttentionListProps {
  readonly items: readonly AttentionItem[];
  readonly title?: string;
}

export function AttentionList({ items, title = 'Needs your attention' }: AttentionListProps) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const live = items.filter((item) => item.count > 0);
  if (live.length === 0) return null;

  const colourFor = (tone: AttentionTone = 'warning') => {
    switch (tone) {
      case 'danger':
        return theme.colors.danger;
      case 'info':
        return theme.colors.info;
      case 'success':
        return theme.colors.success;
      default:
        return theme.colors.warningText;
    }
  };

  const tintFor = (tone: AttentionTone = 'warning') => {
    switch (tone) {
      case 'danger':
        return theme.colors.dangerTint;
      case 'info':
        return theme.colors.infoTint;
      case 'success':
        return theme.colors.successTint;
      default:
        return theme.colors.warningTint;
    }
  };

  return (
    <View style={styles.wrap}>
      <Text variant="label" color="muted" style={styles.title}>
        {title}
      </Text>

      <View style={styles.card}>
        {live.map((item, index) => {
          const colour = colourFor(item.tone);
          return (
            <Pressable
              key={item.key}
              onPress={item.onPress}
              accessibilityRole="button"
              accessibilityLabel={`${item.count} ${item.label}`}
              style={({ pressed }) => [
                styles.row,
                index > 0 && styles.divided,
                pressed && styles.pressed,
              ]}
            >
              <View style={[styles.iconWell, { backgroundColor: tintFor(item.tone) }]}>
                <Ionicons name={item.icon} size={15} color={colour} />
              </View>

              <Text variant="bodyMedium" style={styles.label} numberOfLines={2}>
                {item.label}
              </Text>

              <View style={[styles.badge, { backgroundColor: tintFor(item.tone) }]}>
                <Text variant="micro" tabular style={{ color: colour }}>
                  {item.count}
                </Text>
              </View>

              <Ionicons name="chevron-forward" size={15} color={theme.colors.textMuted} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    wrap: { marginTop: theme.spacing.xl },
    title: { marginBottom: theme.spacing.sm },
    card: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radius.xl,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.border,
      overflow: 'hidden',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
      minHeight: theme.minTouchTarget,
    },
    divided: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border,
    },
    pressed: { backgroundColor: theme.colors.surfaceSelected },
    iconWell: {
      width: 30,
      height: 30,
      borderRadius: theme.radius.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    label: { flex: 1 },
    badge: {
      minWidth: 24,
      paddingHorizontal: theme.spacing.xs,
      paddingVertical: 2,
      borderRadius: theme.radius.pill,
      alignItems: 'center',
    },
  });
