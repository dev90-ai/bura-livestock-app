/**
 * Role selection — step 1 of sign-up, before any credentials.
 *
 * Four selectable roles. Administrator is absent by design: those accounts are
 * provisioned by the county and log in with credentials they are issued.
 *
 * Each card carries the role's own accent, so the colour a user meets here is
 * the colour their whole app will wear.
 */

import { AuthHeader } from '@/components/auth/AuthHeader';
import { accentColor, accentTint } from '@/components/navigation/TabBar';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import {
  SIGN_UP_ROLE_SPECS,
  type RoleSpec,
  type Theme,
  type UserRole,
} from '@bura/core';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function RoleSelect() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t } = useTranslation();

  const [selected, setSelected] = useState<UserRole | null>(null);

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <AuthHeader
          title={t('auth.chooseRole')}
          subtitle={t('auth.chooseRoleHint')}
          onBack={() => router.back()}
          step={1}
          totalSteps={3}
        />

        <View style={styles.cards}>
          {SIGN_UP_ROLE_SPECS.map((spec) => (
            <RoleCard
              key={spec.role}
              spec={spec}
              selected={selected === spec.role}
              onPress={() => setSelected(spec.role)}
            />
          ))}
        </View>

        <View style={styles.adminNote}>
          <Ionicons name="lock-closed" size={13} color={theme.colors.textMuted} />
          <Text variant="caption" color="muted" style={styles.adminNoteText}>
            County administrator accounts are issued internally. If you are an officer, log in
            with the credentials you were given.
          </Text>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + theme.spacing.md }]}>
        <Button
          label={t('common.continue')}
          disabled={selected === null}
          onPress={() => {
            if (selected === null) return;
            router.push({ pathname: '/(auth)/sign-up', params: { role: selected } });
          }}
        />
      </View>
    </View>
  );
}

function RoleCard({
  spec,
  selected,
  onPress,
}: {
  spec: RoleSpec;
  selected: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();

  const accent = accentColor(spec.accent, theme.colors);
  const tint = accentTint(spec.accent, theme.colors);

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${t(spec.titleKey)}. ${t(spec.blurbKey)}`}
      onPress={onPress}
      style={[
        styles.card,
        selected
          ? { borderColor: accent, borderWidth: 1.5, backgroundColor: tint }
          : { borderColor: theme.colors.border, borderWidth: 1 },
      ]}
    >
      <View style={[styles.cardIcon, { backgroundColor: selected ? theme.colors.surface : tint }]}>
        <Ionicons
          name={spec.icon as keyof typeof Ionicons.glyphMap}
          size={18}
          color={accent}
        />
      </View>

      <View style={styles.cardBody}>
        <Text variant="h3" numberOfLines={1}>
          {t(spec.titleKey)}
        </Text>
        <Text variant="caption" color="secondary" style={styles.cardBlurb}>
          {t(spec.blurbKey)}
        </Text>

        {selected && (
          <View style={styles.caps}>
            {spec.capabilityKeys.map((key) => (
              <View key={key} style={styles.capRow}>
                <Ionicons name="checkmark" size={12} color={accent} />
                <Text variant="caption" color="secondary" style={styles.capText}>
                  {t(key)}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>

      <View
        style={[
          styles.check,
          selected
            ? { backgroundColor: accent, borderColor: accent }
            : { borderColor: theme.colors.borderStrong },
        ]}
      >
        {selected && <Ionicons name="checkmark" size={12} color={theme.colors.textOnAction} />}
      </View>
    </Pressable>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.colors.background },
    content: {
      paddingHorizontal: theme.screenPadding,
      paddingBottom: theme.spacing.xl,
    },
    cards: { gap: theme.spacing.sm },
    card: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: theme.spacing.md,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.surface,
    },
    cardIcon: {
      width: 36,
      height: 36,
      borderRadius: theme.radius.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardBody: { flex: 1 },
    cardBlurb: { marginTop: 2 },
    caps: { marginTop: theme.spacing.sm, gap: 3 },
    capRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs },
    capText: { flex: 1 },
    check: {
      width: 20,
      height: 20,
      borderRadius: theme.radius.pill,
      borderWidth: 1.5,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 2,
    },
    adminNote: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.lg,
      paddingRight: theme.spacing.md,
    },
    adminNoteText: { flex: 1 },
    footer: {
      paddingHorizontal: theme.screenPadding,
      paddingTop: theme.spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border,
      backgroundColor: theme.colors.surface,
    },
  });
