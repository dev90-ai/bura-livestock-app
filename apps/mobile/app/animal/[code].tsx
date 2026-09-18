/**
 * Animal detail.
 *
 * The single most important screen in the product: everything known about one
 * animal, and the QR code that binds the record to the physical ear tag.
 *
 * The trace timeline is shown here in outline. It becomes the real append-only
 * event log in phase 6 — at which point the entries come from the database
 * rather than being derived from the animal's current status.
 */

import { useAnimalByCode, useSetListing, useVerifyAnimal } from '@/features/livestock/useLivestock';
import { useProfile } from '@/stores/session';
import { formatAge, formatSex } from '@/components/livestock/AnimalRow';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ListKit';
import { StatusPill } from '@/components/ui/StatusPill';
import { Text } from '@/components/ui/Text';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import {
  ANIMAL_STATUS_PRESENTATION,
  AnimalStatus,
  UserRole,
  VERIFICATION_STATUS_PRESENTATION,
  VerificationStatus,
  buildQrPayload,
  type Theme,
} from '@bura/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

export default function AnimalDetail() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const { code } = useLocalSearchParams<{ code: string }>();

  const profile = useProfile();
  const { data: animal, isLoading } = useAnimalByCode(code ?? '');
  const verify = useVerifyAnimal();
  const listing = useSetListing();

  // Reading the record is a network call now, so there is a moment before
  // either the animal or the not-found state is known. Showing 'not found'
  // during it would accuse the user of scanning a bad tag.
  if (isLoading) {
    return (
      <View style={styles.root}>
        <ScreenHeader title="Animal" onBack={() => router.back()} />
        <View style={styles.loading}>
          <ActivityIndicator color={theme.colors.actionPrimary} />
        </View>
      </View>
    );
  }

  if (animal === undefined || animal === null) {
    return (
      <View style={styles.root}>
        <ScreenHeader title="Animal" onBack={() => router.back()} />
        <EmptyState
          icon="help-circle-outline"
          title="Animal not found"
          description={`No animal is registered under ${code ?? 'that code'}.`}
          actionLabel="Back to my livestock"
          onAction={() => router.back()}
        />
      </View>
    );
  }

  const verified = animal.verificationStatus === VerificationStatus.VERIFIED;
  const isVet = profile?.role === UserRole.VET_OFFICER;
  const isOwner = profile?.id === animal.ownerId;
  const listed =
    animal.status === AnimalStatus.AVAILABLE_FOR_SALE ||
    animal.status === AnimalStatus.OFFER_PENDING;

  // The signature would come from the server with the record. A placeholder is
  // used here because the mock cannot sign — and deliberately must not, since
  // the HMAC secret never reaches the client.
  const qrPayload = buildQrPayload(animal.code, 'a1b2c3');

  // Capitalised here rather than with `textTransform: 'capitalize'`, which
  // applies to every word in the column and turned "420 kg" into "420 Kg" and
  // "Scar on right flank" into title case.
  const speciesName =
    animal.speciesKey.charAt(0) + animal.speciesKey.slice(1).toLowerCase();

  const facts: readonly (readonly [string, string])[] = [
    ['Species', speciesName],
    ['Breed', animal.breedName ?? '—'],
    ['Sex', formatSex(animal.sex, animal.speciesKey)],
    ['Age', formatAge(animal.estimatedAgeMonths)],
    ['Weight', animal.weightKg === null ? '—' : `${animal.weightKg} kg`],
    ['Colour', animal.colourMarkings ?? '—'],
    ['Marks', animal.distinguishingFeatures ?? 'None recorded'],
    ['Ward', animal.wardName ?? '—'],
    ['Registered', new Date(animal.registeredAt).toLocaleDateString('en-KE')],
  ];

  const timeline = [
    { icon: 'add-circle', label: 'Registered', when: new Date(animal.registeredAt).toLocaleDateString('en-KE'), tone: theme.colors.actionPrimary },
    ...(verified
      ? [
          {
            icon: 'shield-checkmark',
            label: 'Verified by veterinary officer',
            when: 'Dr Omar Hassan',
            tone: theme.colors.success,
          },
        ]
      : [
          {
            icon: 'hourglass',
            label: 'Awaiting veterinary verification',
            when: 'Requested',
            tone: theme.colors.warningText,
          },
        ]),
    ...(animal.askingPrice !== null
      ? [
          {
            icon: 'pricetag',
            label: `Listed at KSh ${animal.askingPrice.toLocaleString()}`,
            when: 'On the marketplace',
            tone: theme.colors.info,
          },
        ]
      : []),
  ];

  return (
    <View style={styles.root}>
      <ScreenHeader
        title={animal.code}
        subtitle={`${animal.breedName ?? ''} · ${formatSex(animal.sex, animal.speciesKey)}`}
        onBack={() => router.back()}
      />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.qrPanel}>
            <View style={styles.qrFrame}>
              <QRCode
                value={qrPayload}
                size={104}
                backgroundColor="transparent"
                color={theme.colors.textPrimary}
              />
            </View>
            <Text variant="caption" color="muted" tabular>
              {animal.code}
            </Text>
          </View>

          <View style={styles.heroSide}>
            <StatusPill presentation={ANIMAL_STATUS_PRESENTATION[animal.status]} />
            <StatusPill
              presentation={VERIFICATION_STATUS_PRESENTATION[animal.verificationStatus]}
            />
            {animal.askingPrice !== null && (
              <View style={styles.price}>
                <Text variant="caption" color="secondary">
                  Asking price
                </Text>
                <Text variant="numericLarge" tabular>
                  KSh {animal.askingPrice.toLocaleString()}
                </Text>
              </View>
            )}
          </View>
        </View>

        <View style={styles.card}>
          {facts.map(([label, value], index) => (
            <View key={label} style={[styles.factRow, index > 0 && styles.factDivided]}>
              <Text variant="caption" color="secondary" style={styles.factLabel}>
                {label}
              </Text>
              <Text variant="bodyMedium" style={styles.factValue} numberOfLines={2}>
                {value}
              </Text>
            </View>
          ))}
        </View>

        <Text variant="h3" style={styles.sectionTitle}>
          Traceability
        </Text>
        <View style={styles.card}>
          {timeline.map((step, index) => (
            <View key={step.label} style={styles.timelineRow}>
              <View style={styles.timelineRail}>
                <View style={[styles.timelineDot, { backgroundColor: step.tone }]}>
                  <Ionicons
                    name={step.icon as keyof typeof Ionicons.glyphMap}
                    size={11}
                    color={theme.colors.textOnAction}
                  />
                </View>
                {index < timeline.length - 1 && <View style={styles.timelineLine} />}
              </View>
              <View style={styles.timelineText}>
                <Text variant="bodyMedium">{step.label}</Text>
                <Text variant="caption" color="muted">
                  {step.when}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {/* Actions depend on who is looking. The server enforces all of this
            regardless; showing a button nobody may press only wastes a tap. */}
        <View style={styles.actions}>
          {(verify.error != null || listing.error != null) && (
            <Text variant="caption" color="danger" align="center">
              {(verify.error ?? listing.error) instanceof Error
                ? ((verify.error ?? listing.error) as Error).message
                : 'That did not work. Please try again.'}
            </Text>
          )}

          {isVet && !verified && (
            <>
              <Button
                label="Verify this animal"
                icon="shield-checkmark"
                loading={verify.isPending}
                onPress={() =>
                  verify.mutate({
                    animalId: animal.id,
                    passed: true,
                    notes: 'Passed inspection',
                  })
                }
              />
              <Button
                label="Reject — not fit for sale"
                icon="close-circle"
                variant="secondary"
                loading={verify.isPending}
                onPress={() =>
                  verify.mutate({
                    animalId: animal.id,
                    passed: false,
                    notes: 'Did not pass inspection',
                  })
                }
              />
              <Text variant="caption" color="muted" align="center">
                Verifying allows the owner to list this animal. Rejecting flags it and blocks
                it from trade.
              </Text>
            </>
          )}

          {isVet && verified && (
            <Text variant="caption" color="success" align="center">
              You have verified this animal. The owner can now list it for sale.
            </Text>
          )}

          {isOwner && (
            <>
              <Button
                label={listed ? 'Remove from marketplace' : 'List for sale'}
                icon="pricetag"
                variant={listed ? 'secondary' : 'primary'}
                loading={listing.isPending}
                disabled={!verified && !listed}
                onPress={() =>
                  listing.mutate({
                    animalId: animal.id,
                    list: !listed,
                    // Indicative pricing until an explicit price step exists.
                    askingPrice: listed ? null : Math.max(1000, Math.round((animal.weightKg ?? 30) * 420)),
                  })
                }
              />
              {!verified && (
                <Text variant="caption" color="warning" align="center">
                  This animal must be verified by a veterinary officer before it can be listed.
                </Text>
              )}
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.colors.background },
    loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    content: { padding: theme.screenPadding, paddingBottom: theme.spacing.xxxl },
    hero: { flexDirection: 'row', gap: theme.spacing.md },
    qrPanel: {
      alignItems: 'center',
      gap: theme.spacing.xs,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    qrFrame: {
      padding: theme.spacing.xs,
      borderRadius: theme.radius.md,
      borderWidth: 2,
      borderColor: theme.colors.accent,
      backgroundColor: theme.colors.surface,
    },
    heroSide: { flex: 1, gap: theme.spacing.sm, justifyContent: 'center' },
    price: {
      marginTop: theme.spacing.xs,
      padding: theme.spacing.sm,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.surfaceSelected,
    },
    card: {
      marginTop: theme.spacing.lg,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
      overflow: 'hidden',
    },
    factRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm + 1,
      gap: theme.spacing.md,
    },
    factDivided: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border,
    },
    factLabel: { width: 86 },
    factValue: { flex: 1 },
    sectionTitle: { marginTop: theme.spacing.xl },
    timelineRow: {
      flexDirection: 'row',
      gap: theme.spacing.md,
      paddingHorizontal: theme.spacing.md,
      paddingTop: theme.spacing.md,
    },
    timelineRail: { alignItems: 'center', width: 20 },
    timelineDot: {
      width: 20,
      height: 20,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    timelineLine: {
      flex: 1,
      width: 1.5,
      backgroundColor: theme.colors.border,
      marginVertical: 2,
    },
    timelineText: { flex: 1, paddingBottom: theme.spacing.md, gap: 1 },
    actions: { marginTop: theme.spacing.xl, gap: theme.spacing.sm },
  });
