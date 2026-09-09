/**
 * Role selection — the first step of sign-up, before any credentials.
 *
 * Brief 4 is specific: two large tappable cards, not a dropdown and not radio
 * buttons in a list. Selecting one highlights it with the primary green border
 * and a filled check; Continue stays disabled until a choice is made.
 *
 * Administrator is never selectable. Those accounts are provisioned internally
 * and log in through a separate route.
 */

import { AuthHeader } from '@/components/auth/AuthHeader';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import { UserRole, type Theme } from '@bura/core';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type SelectableRole = Extract<UserRole, 'FARMER' | 'BUYER'>;

export default function RoleSelect() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t } = useTranslation();

  const [selected, setSelected] = useState<SelectableRole | null>(null);
  const [comparing, setComparing] = useState(false);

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

        <RoleCard
          icon="leaf"
          title={t('auth.farmerTitle')}
          body={t('auth.farmerBody')}
          selected={selected === UserRole.FARMER}
          onPress={() => setSelected(UserRole.FARMER)}
        />

        <RoleCard
          icon="business"
          title={t('auth.buyerTitle')}
          body={t('auth.buyerBody')}
          tone="processing"
          selected={selected === UserRole.BUYER}
          onPress={() => setSelected(UserRole.BUYER)}
        />

        <Pressable
          accessibilityRole="button"
          onPress={() => setComparing(true)}
          style={styles.notSure}
          hitSlop={8}
        >
          <Ionicons name="help-circle-outline" size={17} color={theme.colors.actionPrimary} />
          <Text variant="captionMedium" color="action">
            {t('auth.notSure')}
          </Text>
        </Pressable>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + theme.spacing.lg }]}>
        <Button
          label={t('common.continue')}
          disabled={selected === null}
          onPress={() => {
            if (selected === null) return;
            router.push({ pathname: '/(auth)/sign-up', params: { role: selected } });
          }}
        />
      </View>

      <ComparisonSheet visible={comparing} onClose={() => setComparing(false)} />
    </View>
  );
}

function RoleCard({
  icon,
  title,
  body,
  selected,
  onPress,
  tone = 'primary',
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  selected: boolean;
  onPress: () => void;
  tone?: 'primary' | 'processing';
}) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const accent = tone === 'processing' ? theme.colors.processing : theme.colors.actionPrimary;
  const accentTint =
    tone === 'processing' ? theme.colors.processingTint : theme.colors.actionPrimaryTint;

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${title}. ${body}`}
      onPress={onPress}
      style={[
        styles.card,
        {
          borderColor: selected ? accent : theme.colors.border,
          borderWidth: selected ? 2 : 1,
          backgroundColor: selected ? accentTint : theme.colors.surface,
        },
      ]}
    >
      <View style={styles.cardTop}>
        <View style={[styles.cardIcon, { backgroundColor: accentTint }]}>
          <Ionicons name={icon} size={24} color={accent} />
        </View>

        <View
          style={[
            styles.check,
            selected
              ? { backgroundColor: accent, borderColor: accent }
              : { borderColor: theme.colors.borderStrong },
          ]}
        >
          {selected && (
            <Ionicons name="checkmark" size={15} color={theme.colors.textOnAction} />
          )}
        </View>
      </View>

      <Text variant="h3" style={styles.cardTitle}>
        {title}
      </Text>
      <Text variant="body" color="secondary">
        {body}
      </Text>
    </Pressable>
  );
}

/** Bottom sheet comparing the two roles, per brief 4. */
function ComparisonSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();

  const rows: readonly { label: string; farmer: boolean; buyer: boolean }[] = [
    { label: 'Register and tag animals', farmer: true, buyer: false },
    { label: 'Sell animals on the market', farmer: true, buyer: false },
    { label: 'Request health verification', farmer: true, buyer: false },
    { label: 'Buy animals on the market', farmer: false, buyer: true },
    { label: 'Record slaughter and processing', farmer: false, buyer: true },
    { label: 'Create meat batches', farmer: false, buyer: true },
    { label: 'Scan a tag to verify an animal', farmer: true, buyer: true },
    { label: 'Request a movement permit', farmer: true, buyer: true },
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + theme.spacing.xl }]}>
        <View style={styles.grabber} />
        <Text variant="h2" style={styles.sheetTitle}>
          Which account do I need?
        </Text>
        <Text variant="body" color="secondary" style={styles.sheetBody}>
          You cannot change this later, so pick the one that matches what you do.
        </Text>

        <View style={styles.tableHead}>
          <View style={styles.tableLabel} />
          <Text variant="captionMedium" color="secondary" style={styles.tableCol}>
            Farmer
          </Text>
          <Text variant="captionMedium" color="secondary" style={styles.tableCol}>
            Trader
          </Text>
        </View>

        {rows.map((row) => (
          <View key={row.label} style={styles.tableRow}>
            <Text variant="body" style={styles.tableLabel}>
              {row.label}
            </Text>
            <View style={styles.tableCol}>
              <Ionicons
                name={row.farmer ? 'checkmark-circle' : 'remove'}
                size={18}
                color={row.farmer ? theme.colors.success : theme.colors.textMuted}
              />
            </View>
            <View style={styles.tableCol}>
              <Ionicons
                name={row.buyer ? 'checkmark-circle' : 'remove'}
                size={18}
                color={row.buyer ? theme.colors.success : theme.colors.textMuted}
              />
            </View>
          </View>
        ))}

        <Button label="Got it" variant="secondary" onPress={onClose} style={styles.sheetAction} />
      </View>
    </Modal>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    content: {
      paddingHorizontal: theme.screenPadding,
      paddingBottom: theme.spacing.xxl,
      gap: theme.spacing.lg,
    },
    card: {
      padding: theme.spacing.xl,
      borderRadius: theme.radius.xl,
    },
    cardTop: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      marginBottom: theme.spacing.lg,
    },
    cardIcon: {
      width: 52,
      height: 52,
      borderRadius: theme.radius.lg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    check: {
      width: 26,
      height: 26,
      borderRadius: theme.radius.pill,
      borderWidth: 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardTitle: {
      marginBottom: theme.spacing.xs,
    },
    notSure: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'center',
      gap: theme.spacing.xs,
      minHeight: theme.minTouchTarget,
      paddingHorizontal: theme.spacing.lg,
    },
    footer: {
      paddingHorizontal: theme.screenPadding,
      paddingTop: theme.spacing.lg,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border,
      backgroundColor: theme.colors.surface,
    },
    scrim: {
      flex: 1,
      backgroundColor: theme.colors.scrim,
    },
    sheet: {
      backgroundColor: theme.colors.surface,
      borderTopLeftRadius: theme.radius.xxl,
      borderTopRightRadius: theme.radius.xxl,
      paddingHorizontal: theme.screenPadding,
      paddingTop: theme.spacing.md,
    },
    grabber: {
      alignSelf: 'center',
      width: 40,
      height: 4,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.borderStrong,
      marginBottom: theme.spacing.lg,
    },
    sheetTitle: {
      marginBottom: theme.spacing.xs,
    },
    sheetBody: {
      marginBottom: theme.spacing.xl,
    },
    tableHead: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingBottom: theme.spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border,
    },
    tableRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: theme.spacing.md,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border,
    },
    tableLabel: {
      flex: 1,
      paddingRight: theme.spacing.sm,
    },
    tableCol: {
      width: 64,
      alignItems: 'center',
    },
    sheetAction: {
      marginTop: theme.spacing.xl,
    },
  });
