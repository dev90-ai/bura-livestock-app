/**
 * Empty and error states.
 *
 * Brief 16: "Empty screens are invitations, not dead ends." Every empty list
 * gets an icon, one line of explanation and a primary action. Error states say
 * what failed and what to do next, and never show a raw code.
 */

import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Button } from './Button';
import { Text } from './Text';
import { Ionicons } from '@expo/vector-icons';
import { ApiError, type Theme } from '@bura/core';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

export interface EmptyStateProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Danger tone for failures, neutral for genuinely empty lists. */
  tone?: 'neutral' | 'danger';
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  tone = 'neutral',
}: EmptyStateProps) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const iconColor = tone === 'danger' ? theme.colors.danger : theme.colors.textMuted;
  const iconBackground =
    tone === 'danger' ? theme.colors.dangerTint : theme.colors.surfaceSelected;

  return (
    <View style={styles.container}>
      <View style={[styles.iconWell, { backgroundColor: iconBackground }]}>
        <Ionicons name={icon} size={32} color={iconColor} />
      </View>

      <Text variant="h3" align="center" style={styles.title}>
        {title}
      </Text>

      {description !== undefined && (
        <Text variant="body" color="secondary" align="center" style={styles.description}>
          {description}
        </Text>
      )}

      {actionLabel !== undefined && onAction !== undefined && (
        <View style={styles.action}>
          <Button
            label={actionLabel}
            onPress={onAction}
            variant={tone === 'danger' ? 'secondary' : 'primary'}
            fullWidth={false}
          />
        </View>
      )}
    </View>
  );
}

/**
 * Render a caught error as an empty state.
 *
 * Only `ApiError` produces specific copy; anything else falls back to a generic
 * message, because an unexpected exception's own text is developer-facing and
 * frequently alarming.
 */
export function ErrorState({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry?: () => void;
}) {
  const { t } = useTranslation();

  const isApiError = ApiError.is(error);
  const key = isApiError ? error.i18nKey : 'error.UNKNOWN';
  const retryable = !isApiError || error.retryable;

  return (
    <EmptyState
      icon={isApiError && error.code === 'OFFLINE' ? 'cloud-offline-outline' : 'alert-circle-outline'}
      tone="danger"
      title={t(`${key}.title`, { defaultValue: t('error.UNKNOWN.title') })}
      description={t(`${key}.body`, { defaultValue: t('error.UNKNOWN.body') })}
      {...(retryable && onRetry !== undefined
        ? { actionLabel: t('common.tryAgain'), onAction: onRetry }
        : {})}
    />
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.xxxl,
      paddingVertical: theme.spacing.huge,
    },
    iconWell: {
      width: 72,
      height: 72,
      borderRadius: theme.radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: theme.spacing.xl,
    },
    title: {
      marginBottom: theme.spacing.sm,
    },
    description: {
      maxWidth: 320,
    },
    action: {
      marginTop: theme.spacing.xxl,
    },
  });
