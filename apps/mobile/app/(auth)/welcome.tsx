/**
 * Welcome screen.
 *
 * The visual treatment of brief 4: a full-bleed deep-green header carrying the
 * brand, with a white sheet overlapping it on rounded top corners. The language
 * toggle is here, before login, because a farmer who reads only Kiswahili must
 * be able to switch before they meet their first form.
 *
 * PHASE 1: the two role buttons at the bottom are a scaffold for walking the
 * navigation shell. Phase 2 replaces them with the real sign-up and login flow,
 * and the role is chosen on a dedicated selection screen instead.
 */

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { setLanguage } from '@/i18n';
import { useSessionStore } from '@/stores/session';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import { Language, UserRole, type Theme } from '@bura/core';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

export default function Welcome() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const signInAs = useSessionStore((s) => s.signInAs);
  const { t, i18n } = useTranslation();

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + theme.spacing.xl }]}>
        <View style={styles.languageRow}>
          {[Language.EN, Language.SW].map((code) => (
            <Pressable
              key={code}
              accessibilityRole="radio"
              accessibilityState={{ selected: i18n.language === code }}
              onPress={() => void setLanguage(code)}
              style={[
                styles.languageChip,
                i18n.language === code && styles.languageChipActive,
              ]}
            >
              <Text variant="captionMedium" color="onBrand">
                {code === Language.EN ? 'English' : 'Kiswahili'}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.brand}>
          <View style={styles.mark}>
            <Ionicons name="qr-code" size={30} color={theme.colors.accent} />
          </View>
          <Text variant="display" color="onBrand">
            Bura Livestock
          </Text>
          <Text variant="bodyLarge" color="onBrand" style={styles.tagline}>
            One animal, one identity — from the homestead to the meat counter.
          </Text>
        </View>
      </View>

      <ScrollView
        style={styles.sheet}
        contentContainerStyle={[
          styles.sheetContent,
          { paddingBottom: insets.bottom + theme.spacing.xxl },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text variant="h2">Get started</Text>
        <Text variant="body" color="secondary" style={styles.sheetBody}>
          Register your animals, trade with verified buyers, and follow every animal through
          the chain.
        </Text>

        <View style={styles.actions}>
          <Button label={t('onboarding.getStarted')} onPress={() => {}} disabled />
          <Button
            label={t('onboarding.haveAccount')}
            variant="secondary"
            onPress={() => {}}
            disabled
          />
        </View>

        <View style={styles.scaffold}>
          <View style={styles.scaffoldHeader}>
            <Ionicons name="construct-outline" size={15} color={theme.colors.accentText} />
            <Text variant="captionMedium" color="accent">
              Phase 1 preview
            </Text>
          </View>
          <Text variant="caption" color="secondary" style={styles.scaffoldBody}>
            Sign-up and login arrive in phase 2. For now, open either shell to walk the
            navigation, theme and tab bar.
          </Text>
          <View style={styles.scaffoldActions}>
            <Button
              label="Open farmer shell"
              variant="ghost"
              size="medium"
              icon="leaf-outline"
              onPress={() => signInAs(UserRole.FARMER)}
            />
            <Button
              label="Open trader shell"
              variant="ghost"
              size="medium"
              icon="business-outline"
              onPress={() => signInAs(UserRole.BUYER)}
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: theme.colors.brandSurface,
    },
    header: {
      paddingHorizontal: theme.screenPadding,
      paddingBottom: theme.spacing.huge,
    },
    languageRow: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: theme.spacing.sm,
    },
    languageChip: {
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs + 2,
      borderRadius: theme.radius.pill,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.28)',
    },
    languageChipActive: {
      backgroundColor: 'rgba(255,255,255,0.18)',
      borderColor: 'rgba(255,255,255,0.55)',
    },
    brand: {
      marginTop: theme.spacing.xxxl,
      gap: theme.spacing.md,
    },
    mark: {
      width: 60,
      height: 60,
      borderRadius: theme.radius.xl,
      backgroundColor: 'rgba(255,255,255,0.12)',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: theme.spacing.xs,
    },
    tagline: {
      opacity: 0.86,
      maxWidth: 320,
    },
    sheet: {
      flex: 1,
      backgroundColor: theme.colors.surface,
      borderTopLeftRadius: theme.radius.xxl,
      borderTopRightRadius: theme.radius.xxl,
    },
    sheetContent: {
      paddingHorizontal: theme.screenPadding,
      paddingTop: theme.spacing.xxl,
    },
    sheetBody: {
      marginTop: theme.spacing.sm,
    },
    actions: {
      marginTop: theme.spacing.xxl,
      gap: theme.spacing.md,
    },
    scaffold: {
      marginTop: theme.spacing.xxxl,
      padding: theme.spacing.lg,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.background,
    },
    scaffoldHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    scaffoldBody: {
      marginTop: theme.spacing.xs,
    },
    scaffoldActions: {
      marginTop: theme.spacing.md,
      gap: theme.spacing.xs,
    },
  });
