/**
 * One animal in a list.
 *
 * Dense by design — code, breed, sex, age, weight, ward and status all fit in
 * ~76px so six rows are visible at once. A farmer working through a herd is
 * scanning for one animal, not admiring cards.
 *
 * The photo slot falls back to a species glyph rather than a grey box: most
 * animals will not have a photograph for a while, and an empty rectangle
 * repeated forty times reads as broken.
 */

import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { SpeciesIcon } from './SpeciesIcon';
import { StatusPill } from '@/components/ui/StatusPill';
import { Text } from '@/components/ui/Text';
import { Ionicons } from '@expo/vector-icons';
import {
  AnimalSex,
  VerificationStatus,
  animalStatusPresentation,
  type AnimalStatus,
  type Theme,
} from '@bura/core';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

export interface AnimalRowData {
  readonly id: string;
  readonly code: string;
  readonly speciesKey: string;
  readonly breedName: string | null;
  readonly sex: AnimalSex;
  readonly status: AnimalStatus;
  readonly verificationStatus: VerificationStatus;
  readonly estimatedAgeMonths: number | null;
  readonly weightKg: number | null;
  readonly wardName: string | null;
  readonly primaryPhotoUrl: string | null;
  /** Shown on the right when the animal is listed. */
  readonly price?: number | null;
  /**
   * The seller has accepted an offer and the sale is not finished.
   *
   * Shown so a rival buyer does not waste an offer on an animal that is
   * already spoken for — which, before this, ended in the seller being handed
   * a database constraint name.
   */
  readonly saleAgreed?: boolean;
}

/** "3y 4m" reads faster than "40 months" when comparing animals. */
export function formatAge(months: number | null): string {
  if (months === null) return '—';
  const years = Math.floor(months / 12);
  const rest = months % 12;
  if (years === 0) return `${rest}m`;
  if (rest === 0) return `${years}y`;
  return `${years}y ${rest}m`;
}

/**
 * Sex, in the words the trade actually uses.
 *
 * A castrated male is species-specific: a steer in cattle, a wether in sheep
 * and goats, a gelding in donkeys. Calling a castrated goat a "steer" marks the
 * app as written by someone who has not kept livestock.
 */
export function formatSex(sex: AnimalSex, speciesKey?: string): string {
  switch (sex) {
    case AnimalSex.MALE:
      return 'Male';
    case AnimalSex.FEMALE:
      return 'Female';
    case AnimalSex.CASTRATED_MALE:
      switch (speciesKey) {
        case 'CATTLE':
          return 'Steer';
        case 'GOAT':
        case 'SHEEP':
          return 'Wether';
        case 'DONKEY':
        case 'CAMEL':
          return 'Gelding';
        default:
          return 'Castrated';
      }
  }
}

export function AnimalRow({
  animal,
  onPress,
}: {
  animal: AnimalRowData;
  onPress?: () => void;
}) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const verified = animal.verificationStatus === VerificationStatus.VERIFIED;
  const details = [
    animal.breedName,
    formatSex(animal.sex, animal.speciesKey),
    formatAge(animal.estimatedAgeMonths),
    animal.weightKg === null ? null : `${animal.weightKg}kg`,
  ]
    .filter((part): part is string => part !== null)
    .join(' · ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${animal.code}, ${details}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.thumb}>
        {animal.primaryPhotoUrl !== null ? (
          <Image
            source={{ uri: animal.primaryPhotoUrl }}
            style={styles.thumbImage}
            contentFit="cover"
            transition={150}
          />
        ) : (
          <SpeciesIcon speciesKey={animal.speciesKey} size={22} />
        )}
      </View>

      <View style={styles.body}>
        <View style={styles.codeRow}>
          <Text variant="label" numberOfLines={1} tabular>
            {animal.code}
          </Text>
          {verified && (
            <Ionicons name="shield-checkmark" size={13} color={theme.colors.success} />
          )}
        </View>

        <Text variant="caption" color="secondary" numberOfLines={1}>
          {details}
        </Text>

        <View style={styles.metaRow}>
          <StatusPill
            presentation={animalStatusPresentation(animal.status, animal.saleAgreed)}
            size="small"
          />
          {animal.wardName !== null && (
            <Text variant="caption" color="muted" numberOfLines={1}>
              {animal.wardName}
            </Text>
          )}
        </View>
      </View>

      {animal.saleAgreed === true ? (
        <View style={styles.priceCol}>
          <View style={styles.soldChip}>
            <Text variant="micro" color="danger">
              SOLD
            </Text>
          </View>
          {animal.price != null && (
            <Text variant="caption" color="muted" numberOfLines={1}>
              KSh {animal.price.toLocaleString()}
            </Text>
          )}
        </View>
      ) : animal.price != null ? (
        <View style={styles.priceCol}>
          <Text variant="numeric" tabular numberOfLines={1}>
            {animal.price.toLocaleString()}
          </Text>
          <Text variant="caption" color="muted">
            KSh
          </Text>
        </View>
      ) : (
        <Ionicons name="chevron-forward" size={16} color={theme.colors.textMuted} />
      )}
    </Pressable>
  );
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
    },
    pressed: { backgroundColor: theme.colors.surfaceSelected },
    thumb: {
      width: 46,
      height: 46,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.background,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    thumbImage: { width: '100%', height: '100%' },
    body: { flex: 1, gap: 2 },
    codeRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      marginTop: 1,
    },
    priceCol: { alignItems: 'flex-end', gap: theme.spacing.xxs },
    soldChip: {
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 2,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.dangerTint,
    },
  });
