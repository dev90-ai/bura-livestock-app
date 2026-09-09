/**
 * Placeholder for a screen whose module has not been built yet.
 *
 * Deliberately states which delivery phase fills it in, so a walkthrough of the
 * shell never leaves anyone guessing whether a screen is missing or broken.
 * Every use of this component is removed by the phase it names.
 */

import { Screen } from './Screen';
import { Text } from './Text';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import type { Theme } from '@bura/core';
import { StyleSheet, View } from 'react-native';

export interface PhasePlaceholderProps {
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  /** Delivery phase from brief 17 that implements this screen. */
  phase: number;
  /** What the finished screen will do. */
  summary: string;
  /** The specific capabilities the phase delivers. */
  delivers: readonly string[];
}

export function PhasePlaceholder({
  title,
  icon,
  phase,
  summary,
  delivers,
}: PhasePlaceholderProps) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <Screen scroll>
      <View style={styles.header}>
        <View style={styles.iconWell}>
          <Ionicons name={icon} size={28} color={theme.colors.actionPrimary} />
        </View>
        <Text variant="h1">{title}</Text>
        <View style={styles.phaseTag}>
          <Ionicons name="construct-outline" size={13} color={theme.colors.accentText} />
          <Text variant="captionMedium" color="accent">
            Phase {phase}
          </Text>
        </View>
      </View>

      <Text variant="body" color="secondary" style={styles.summary}>
        {summary}
      </Text>

      <View style={styles.list}>
        {delivers.map((item) => (
          <View key={item} style={styles.listRow}>
            <Ionicons
              name="ellipse"
              size={6}
              color={theme.colors.textMuted}
              style={styles.bullet}
            />
            <Text variant="body" color="secondary" style={styles.listText}>
              {item}
            </Text>
          </View>
        ))}
      </View>
    </Screen>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    header: {
      paddingTop: theme.spacing.xxxl,
      gap: theme.spacing.md,
      alignItems: 'flex-start',
    },
    iconWell: {
      width: 56,
      height: 56,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.actionPrimaryTint,
      alignItems: 'center',
      justifyContent: 'center',
    },
    phaseTag: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      backgroundColor: theme.colors.accentTint,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radius.pill,
    },
    summary: {
      marginTop: theme.spacing.xl,
    },
    list: {
      marginTop: theme.spacing.xl,
      gap: theme.spacing.md,
    },
    listRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: theme.spacing.md,
    },
    bullet: {
      marginTop: 8,
    },
    listText: {
      flex: 1,
    },
  });
