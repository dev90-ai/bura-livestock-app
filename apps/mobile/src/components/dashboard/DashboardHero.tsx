/**
 * The headline panel at the top of every dashboard.
 *
 * The dashboards were a grid of six equal cards, which gave a farmer with one
 * animal and a county register of nine thousand exactly the same visual
 * weight. This puts one number first -- the one that answers "how am I doing"
 * for that role -- and demotes the rest to a supporting row.
 *
 * No gradient library: the depth comes from a tinted panel, a hairline border
 * and a soft accent bar. That renders identically on every Android version in
 * the county rather than depending on a native module.
 */

import { Text } from '@/components/ui/Text';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import { accentColor, accentTint } from '@/components/navigation/TabBar';
import type { RoleAccent, Theme } from '@bura/core';
import { Pressable, StyleSheet, View } from 'react-native';

export interface HeroMetric {
  readonly label: string;
  readonly value: string | number;
  readonly onPress?: () => void;
}

export interface DashboardHeroProps {
  readonly accent: RoleAccent;
  /** The one figure that matters most for this role. */
  readonly headline: string | number;
  readonly headlineLabel: string;
  /** One line of context under the headline, e.g. what it is made of. */
  readonly caption?: string;
  readonly icon: keyof typeof Ionicons.glyphMap;
  /** Two or three supporting figures. More than three stops being a summary. */
  readonly metrics: readonly HeroMetric[];
  /** Shows a live dot when the realtime channel is connected. */
  readonly live?: boolean;
  readonly onPress?: () => void;
}

export function DashboardHero({
  accent,
  headline,
  headlineLabel,
  caption,
  icon,
  metrics,
  live = false,
  onPress,
}: DashboardHeroProps) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const colour = accentColor(accent, theme.colors);
  const tint = accentTint(accent, theme.colors);

  const body = (
    <View style={[styles.panel, { borderColor: colour + '33' }]}>
      <View style={[styles.accentBar, { backgroundColor: colour }]} />

      <View style={styles.head}>
        <View style={[styles.iconWell, { backgroundColor: tint }]}>
          <Ionicons name={icon} size={18} color={colour} />
        </View>

        {live && (
          <View style={styles.live}>
            <View style={[styles.dot, { backgroundColor: theme.colors.success }]} />
            <Text variant="micro" color="muted">
              Live
            </Text>
          </View>
        )}
      </View>

      <Text variant="display" tabular style={[styles.headline, { color: colour }]}>
        {headline}
      </Text>
      <Text variant="bodyMedium" color="secondary">
        {headlineLabel}
      </Text>
      {caption !== undefined && (
        <Text variant="caption" color="muted" style={styles.caption}>
          {caption}
        </Text>
      )}

      {metrics.length > 0 && (
        <View style={styles.metrics}>
          {metrics.map((metric) => (
            <Pressable
              key={metric.label}
              style={styles.metric}
              onPress={metric.onPress}
              disabled={metric.onPress === undefined}
              accessibilityRole={metric.onPress === undefined ? undefined : 'button'}
              accessibilityLabel={`${metric.label}: ${metric.value}`}
            >
              <Text variant="numeric" tabular>
                {metric.value}
              </Text>
              <Text variant="micro" color="muted" numberOfLines={2}>
                {metric.label}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );

  if (onPress === undefined) return body;

  return (
    <Pressable onPress={onPress} accessibilityRole="button">
      {body}
    </Pressable>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    panel: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      padding: theme.spacing.lg,
      paddingTop: theme.spacing.lg + 4,
      overflow: 'hidden',
    },
    // A 3px bar rather than a tinted background: the numbers stay on the
    // surface colour, which keeps them legible in direct sun.
    accentBar: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      height: 3,
    },
    head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    iconWell: {
      width: 36,
      height: 36,
      borderRadius: theme.radius.lg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    live: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs },
    dot: { width: 6, height: 6, borderRadius: 3 },
    headline: { marginTop: theme.spacing.md },
    caption: { marginTop: theme.spacing.xxs },
    metrics: {
      flexDirection: 'row',
      marginTop: theme.spacing.lg,
      paddingTop: theme.spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border,
    },
    metric: { flex: 1, gap: theme.spacing.xxs },
  });
