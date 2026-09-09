/**
 * A screen whose full behaviour lands in a later phase, rendered as a real
 * screen rather than a note.
 *
 * It keeps the chrome a finished screen has — header, stat strip, section
 * rows — and shows genuine seeded figures, so the navigation and the shape of
 * the module can be reviewed now. Each row states plainly that the action is
 * not wired yet, which is more honest than a button that silently does nothing.
 */

import { accentColor, accentTint } from '@/components/navigation/TabBar';
import { ScreenHeader } from '@/components/ui/ListKit';
import { StatCard, type StatTone } from '@/components/ui/StatCard';
import { Text } from '@/components/ui/Text';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import { RoleAccent, type Theme } from '@bura/core';
import { ScrollView, StyleSheet, View } from 'react-native';

export interface ModuleStat {
  readonly label: string;
  readonly value: string | number;
  readonly icon: keyof typeof Ionicons.glyphMap;
  readonly tone?: StatTone;
}

export interface ModuleRow {
  readonly icon: keyof typeof Ionicons.glyphMap;
  readonly title: string;
  readonly detail: string;
}

export interface ModuleScreenProps {
  title: string;
  subtitle?: string;
  accent?: RoleAccent;
  stats?: readonly ModuleStat[];
  /** What this module will do, as concrete rows. */
  rows: readonly ModuleRow[];
  /** Delivery phase from the build plan. */
  phase: number;
}

export function ModuleScreen({
  title,
  subtitle,
  accent = RoleAccent.PRIMARY,
  stats = [],
  rows,
  phase,
}: ModuleScreenProps) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const color = accentColor(accent, theme.colors);
  const tint = accentTint(accent, theme.colors);

  return (
    <View style={styles.root}>
      <ScreenHeader title={title} subtitle={subtitle} />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {stats.length > 0 && (
          <View style={styles.stats}>
            {stats.map((stat) => (
              <StatCard
                key={stat.label}
                label={stat.label}
                value={stat.value}
                icon={stat.icon}
                tone={stat.tone ?? 'default'}
              />
            ))}
          </View>
        )}

        <View style={[styles.notice, { backgroundColor: tint }]}>
          <Ionicons name="hammer-outline" size={15} color={color} />
          <Text variant="caption" style={[styles.noticeText, { color }]}>
            This module is built in phase {phase}. The figures above are live from the seeded
            data; the actions below are not wired yet.
          </Text>
        </View>

        <View style={styles.rows}>
          {rows.map((row, index) => (
            <View key={row.title} style={[styles.row, index > 0 && styles.rowDivided]}>
              <View style={[styles.rowIcon, { backgroundColor: tint }]}>
                <Ionicons name={row.icon} size={15} color={color} />
              </View>
              <View style={styles.rowText}>
                <Text variant="bodyMedium">{row.title}</Text>
                <Text variant="caption" color="secondary">
                  {row.detail}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.colors.background },
    content: { padding: theme.screenPadding, paddingBottom: theme.spacing.xxxl },
    stats: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
      marginBottom: theme.spacing.lg,
    },
    notice: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      marginBottom: theme.spacing.lg,
    },
    noticeText: { flex: 1 },
    rows: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border,
      overflow: 'hidden',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
      padding: theme.spacing.md,
    },
    rowDivided: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border,
    },
    rowIcon: {
      width: 30,
      height: 30,
      borderRadius: theme.radius.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    rowText: { flex: 1, gap: 1 },
  });
