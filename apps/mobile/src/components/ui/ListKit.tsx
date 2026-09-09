/**
 * List screen furniture: screen header, search field and filter chips.
 *
 * Grouped because they are only ever used together to build a list screen, and
 * three ~40-line components in three files would spread one idea thin.
 */

import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Text } from './Text';
import { Ionicons } from '@expo/vector-icons';
import type { Theme } from '@bura/core';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/* ------------------------------------------------------------------ *
 * Screen header
 * ------------------------------------------------------------------ */

export interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  actionIcon?: keyof typeof Ionicons.glyphMap;
  onAction?: () => void;
  actionLabel?: string;
}

export function ScreenHeader({
  title,
  subtitle,
  onBack,
  actionIcon,
  onAction,
  actionLabel,
}: ScreenHeaderProps) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.header, { paddingTop: insets.top + theme.spacing.sm }]}>
      {onBack !== undefined && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={onBack}
          hitSlop={8}
          style={styles.headerBack}
        >
          <Ionicons name="arrow-back" size={20} color={theme.colors.textPrimary} />
        </Pressable>
      )}

      <View style={styles.headerText}>
        <Text variant="h2" numberOfLines={1}>
          {title}
        </Text>
        {subtitle !== undefined && (
          <Text variant="caption" color="secondary" numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>

      {actionIcon !== undefined && onAction !== undefined && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={actionLabel ?? 'Action'}
          onPress={onAction}
          hitSlop={8}
          style={[styles.headerAction, { backgroundColor: theme.colors.actionPrimary }]}
        >
          <Ionicons name={actionIcon} size={18} color={theme.colors.textOnAction} />
        </Pressable>
      )}
    </View>
  );
}

/* ------------------------------------------------------------------ *
 * Search
 * ------------------------------------------------------------------ */

export function SearchBar({
  value,
  onChangeText,
  placeholder,
  onPressFilter,
  filterCount = 0,
  style,
}: {
  value: string;
  onChangeText: (next: string) => void;
  placeholder: string;
  onPressFilter?: () => void;
  filterCount?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={[styles.searchRow, style]}>
      <View style={styles.search}>
        <Ionicons name="search" size={16} color={theme.colors.textMuted} />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={theme.colors.textMuted}
          style={styles.searchInput}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel={placeholder}
        />
        {value.length > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            hitSlop={8}
            onPress={() => onChangeText('')}
          >
            <Ionicons name="close-circle" size={16} color={theme.colors.textMuted} />
          </Pressable>
        )}
      </View>

      {onPressFilter !== undefined && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            filterCount > 0 ? `Filters, ${filterCount} active` : 'Filters'
          }
          onPress={onPressFilter}
          style={styles.filterButton}
        >
          <Ionicons name="options-outline" size={18} color={theme.colors.textPrimary} />
          {filterCount > 0 && (
            <View style={[styles.filterDot, { backgroundColor: theme.colors.actionPrimary }]} />
          )}
        </Pressable>
      )}
    </View>
  );
}

/* ------------------------------------------------------------------ *
 * Filter chips
 * ------------------------------------------------------------------ */

export interface ChipOption<T extends string> {
  readonly value: T;
  readonly label: string;
  readonly count?: number;
}

export function FilterChips<T extends string>({
  options,
  selected,
  onSelect,
}: {
  options: readonly ChipOption<T>[];
  selected: T;
  onSelect: (value: T) => void;
}) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chipRow}
    >
      {options.map((option) => {
        const active = option.value === selected;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={option.label}
            onPress={() => onSelect(option.value)}
            style={[
              styles.chip,
              active
                ? {
                    backgroundColor: theme.colors.actionPrimary,
                    borderColor: theme.colors.actionPrimary,
                  }
                : { borderColor: theme.colors.border },
            ]}
          >
            <Text
              variant="captionMedium"
              style={{ color: active ? theme.colors.textOnAction : theme.colors.textSecondary }}
            >
              {option.label}
              {option.count !== undefined ? ` ${option.count}` : ''}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      paddingHorizontal: theme.screenPadding,
      paddingBottom: theme.spacing.sm,
      backgroundColor: theme.colors.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border,
    },
    headerBack: {
      width: 32,
      height: 32,
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: -6,
    },
    headerText: { flex: 1 },
    headerAction: {
      width: 34,
      height: 34,
      borderRadius: theme.radius.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    searchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    search: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      height: 38,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    searchInput: {
      flex: 1,
      padding: 0,
      fontFamily: theme.typography.body.fontFamily,
      fontSize: theme.typography.body.fontSize,
      color: theme.colors.textPrimary,
    },
    filterButton: {
      width: 38,
      height: 38,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    filterDot: {
      position: 'absolute',
      top: 7,
      right: 7,
      width: 6,
      height: 6,
      borderRadius: 3,
    },
    chipRow: {
      gap: theme.spacing.xs + 2,
      paddingVertical: theme.spacing.sm,
    },
    chip: {
      paddingHorizontal: theme.spacing.md,
      height: 30,
      justifyContent: 'center',
      borderRadius: theme.radius.pill,
      borderWidth: 1,
    },
  });
