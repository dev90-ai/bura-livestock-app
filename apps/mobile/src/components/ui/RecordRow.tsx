/**
 * A generic record row.
 *
 * Users, offers, sales, inspections and batches all share the same anatomy:
 * a leading badge, a title, a supporting line, some metadata and a trailing
 * value or chevron. One component keeps them visually identical across the
 * five role shells instead of five near-copies drifting apart.
 */

import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Text } from './Text';
import { Ionicons } from '@expo/vector-icons';
import type { Theme } from '@bura/core';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

export type RowTone = 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'earth';

export interface RecordRowProps {
  title: string;
  subtitle?: string;
  meta?: string;
  /** Ionicons glyph for the leading badge. */
  icon?: keyof typeof Ionicons.glyphMap;
  /** Two-or-three letter initials, used when there is no icon. */
  initials?: string;
  tone?: RowTone;
  /** Right-aligned primary value, e.g. a price. */
  value?: string;
  valueCaption?: string;
  /** A pill rendered under the title, e.g. a status. */
  badge?: ReactNode;
  onPress?: () => void;
  /** Hide the chevron on rows that are not navigable. */
  showChevron?: boolean;
}

export function RecordRow({
  title,
  subtitle,
  meta,
  icon,
  initials,
  tone = 'default',
  value,
  valueCaption,
  badge,
  onPress,
  showChevron = true,
}: RecordRowProps) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const fg = toneColor(tone, theme);
  const bg = toneTint(tone, theme);

  const body = (
    <>
      <View style={[styles.badge, { backgroundColor: bg }]}>
        {icon !== undefined ? (
          <Ionicons name={icon} size={16} color={fg} />
        ) : (
          <Text variant="micro" style={{ color: fg }}>
            {initials ?? '—'}
          </Text>
        )}
      </View>

      <View style={styles.body}>
        <Text variant="label" numberOfLines={1}>
          {title}
        </Text>
        {subtitle !== undefined && (
          <Text variant="caption" color="secondary" numberOfLines={1}>
            {subtitle}
          </Text>
        )}
        {badge !== undefined && <View style={styles.badgeRow}>{badge}</View>}
        {meta !== undefined && (
          <Text variant="caption" color="muted" numberOfLines={1}>
            {meta}
          </Text>
        )}
      </View>

      {value !== undefined ? (
        <View style={styles.valueCol}>
          <Text variant="numeric" tabular numberOfLines={1}>
            {value}
          </Text>
          {valueCaption !== undefined && (
            <Text variant="caption" color="muted">
              {valueCaption}
            </Text>
          )}
        </View>
      ) : (
        onPress !== undefined &&
        showChevron && (
          <Ionicons name="chevron-forward" size={16} color={theme.colors.textMuted} />
        )
      )}
    </>
  );

  if (onPress === undefined) {
    return <View style={styles.row}>{body}</View>;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}${subtitle === undefined ? '' : `. ${subtitle}`}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  );
}

function toneColor(tone: RowTone, theme: Theme): string {
  switch (tone) {
    case 'primary':
      return theme.colors.actionPrimary;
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
    case 'default':
      return theme.colors.textSecondary;
  }
}

function toneTint(tone: RowTone, theme: Theme): string {
  switch (tone) {
    case 'primary':
      return theme.colors.actionPrimaryTint;
    case 'success':
      return theme.colors.successTint;
    case 'warning':
      return theme.colors.warningTint;
    case 'danger':
      return theme.colors.dangerTint;
    case 'info':
      return theme.colors.infoTint;
    case 'earth':
      return theme.colors.processingTint;
    case 'default':
      return theme.colors.background;
  }
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm + 2,
      backgroundColor: theme.colors.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border,
      minHeight: theme.minTouchTarget + 8,
    },
    pressed: { backgroundColor: theme.colors.surfaceSelected },
    badge: {
      width: 36,
      height: 36,
      borderRadius: theme.radius.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    body: { flex: 1, gap: 1 },
    badgeRow: { flexDirection: 'row', marginTop: 3 },
    valueCol: { alignItems: 'flex-end' },
  });
