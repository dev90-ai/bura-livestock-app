/**
 * Register an animal.
 *
 * A guided three-step wizard rather than one long form (brief 10): this
 * audience includes users with limited literacy filling it in outdoors, and a
 * single scrolling wall of twelve inputs is where they give up.
 *
 * The animal ID and QR payload are shown on the confirmation step but are NOT
 * generated here. In the real system they come from a per-species PostgreSQL
 * sequence inside the registering transaction; the mock mints one the same way,
 * server-side of the API boundary, so the client never invents an identity.
 */

import { useReference } from '@/features/reference/useReference';
import { useRegisterAnimal } from '@/features/livestock/useLivestock';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ScreenHeader } from '@/components/ui/ListKit';
import { SpeciesIcon } from '@/components/livestock/SpeciesIcon';
import { Text } from '@/components/ui/Text';
import { useProfile } from '@/stores/session';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import { AnimalSex, buildQrPayload, type Theme, type Uuid } from '@bura/core';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import QRCode from 'react-native-qrcode-svg';

type Step = 'SPECIES' | 'DETAILS' | 'PLACE' | 'DONE';

const STEP_ORDER: readonly Step[] = ['SPECIES', 'DETAILS', 'PLACE'];

export default function RegisterAnimal() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const profile = useProfile();

  const [step, setStep] = useState<Step>('SPECIES');
  const [speciesKey, setSpeciesKey] = useState<string | null>(null);
  const [breedId, setBreedId] = useState<Uuid | null>(null);
  const [sex, setSex] = useState<AnimalSex | null>(null);
  const [ageMonths, setAgeMonths] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [colour, setColour] = useState('');
  const [marks, setMarks] = useState('');
  const [wardId, setWardId] = useState<Uuid | null>(
    (profile?.locationId as Uuid | undefined) ?? null,
  );
  const [createdCode, setCreatedCode] = useState<string | null>(null);
  const register = useRegisterAnimal();

  // Species, breeds and wards come from the database. The app used to offer
  // them from a local fixture whose ids were invented, and registration failed
  // the moment one of those reached Postgres.
  const { data: reference, isLoading: referenceLoading } = useReference();
  const SPECIES = reference?.species ?? [];
  const BREEDS = reference?.breeds ?? [];
  const WARDS = reference?.wards ?? [];

  const species = useMemo(
    () => SPECIES.find((s) => s.key === speciesKey) ?? null,
    [SPECIES, speciesKey],
  );
  const breeds = useMemo(
    () => (species === null ? [] : BREEDS.filter((b) => b.speciesId === species.id)),
    [BREEDS, species],
  );

  const ageValid = ageMonths !== '' && Number(ageMonths) > 0 && Number(ageMonths) < 400;
  const weightValid = weightKg === '' || (Number(weightKg) > 0 && Number(weightKg) < 1500);

  const canContinue =
    step === 'SPECIES'
      ? speciesKey !== null && breedId !== null && sex !== null
      : step === 'DETAILS'
        ? ageValid && weightValid
        : wardId !== null;

  const stepIndex = STEP_ORDER.indexOf(step);

  function goBack() {
    if (stepIndex <= 0) {
      router.back();
      return;
    }
    setStep(STEP_ORDER[stepIndex - 1] as Step);
  }

  function goNext() {
    if (step !== 'PLACE') {
      setStep(STEP_ORDER[stepIndex + 1] as Step);
      return;
    }

    // The code and the identity are minted server-side. A client that could
    // choose either could clone an ear tag already in the field.
    register.mutate(
      {
        speciesId: (species?.id ?? '') as Uuid,
        breedId: (breedId as Uuid | null) ?? null,
        sex: sex as AnimalSex,
        estimatedAgeMonths: Number(ageMonths),
        weightKg: weightKg === '' ? null : Number(weightKg),
        colourMarkings: colour.trim() === '' ? 'Not recorded' : colour.trim(),
        distinguishingFeatures: marks.trim() === '' ? null : marks.trim(),
        locationId: wardId as Uuid,
      },
      {
        onSuccess: (animal) => {
          setCreatedCode(animal.code);
          setStep('DONE');
        },
      },
    );
  }

  /* ---------------- Confirmation ---------------- */

  if (step === 'DONE' && createdCode !== null) {
    return (
      <View style={styles.root}>
        <ScreenHeader title="Animal registered" />
        <ScrollView contentContainerStyle={styles.doneContent}>
          <View style={styles.doneIcon}>
            <Ionicons name="checkmark" size={30} color={theme.colors.textOnAction} />
          </View>
          <Text variant="h1" align="center">
            {createdCode}
          </Text>
          <Text variant="body" color="secondary" align="center" style={styles.doneBody}>
            This animal now has a permanent digital identity. Print the tag and fit it to the
            ear, then request a veterinary check before listing it for sale.
          </Text>

          <View style={styles.qrCard}>
            <View style={styles.qrFrame}>
              <QRCode
                value={buildQrPayload(createdCode, 'a1b2c3')}
                size={132}
                backgroundColor="transparent"
                color={theme.colors.textPrimary}
              />
            </View>
            <Text variant="captionMedium" tabular>
              {createdCode}
            </Text>
            <Text variant="caption" color="muted" align="center">
              The ID is printed under the code so a damaged tag can still be read.
            </Text>
          </View>

          <View style={styles.doneActions}>
            <Button
              label="View animal"
              icon="open-outline"
              onPress={() => router.replace(`/animal/${createdCode}`)}
            />
            <Button
              label="Register another"
              variant="secondary"
              icon="add"
              onPress={() => {
                setCreatedCode(null);
                setSpeciesKey(null);
                setBreedId(null);
                setSex(null);
                setAgeMonths('');
                setWeightKg('');
                setColour('');
                setMarks('');
                setStep('SPECIES');
              }}
            />
            <Button label="Done" variant="ghost" onPress={() => router.back()} />
          </View>
        </ScrollView>
      </View>
    );
  }

  /* ---------------- Wizard ---------------- */

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScreenHeader
        title="Register animal"
        subtitle={`Step ${stepIndex + 1} of 3`}
        onBack={goBack}
      />

      <View style={styles.progress}>
        {STEP_ORDER.map((s, i) => (
          <View
            key={s}
            style={[
              styles.progressBar,
              {
                backgroundColor:
                  i <= stepIndex ? theme.colors.actionPrimary : theme.colors.border,
              },
            ]}
          />
        ))}
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Species and wards come from the database now, so there is a moment
            before there is anything to choose from. An empty grid would read as
            "this app is broken" rather than "still loading". */}
        {referenceLoading && SPECIES.length === 0 && (
          <View style={styles.loadingReference}>
            <ActivityIndicator color={theme.colors.actionPrimary} />
            <Text variant="caption" color="secondary">
              Loading species and wards…
            </Text>
          </View>
        )}

        {step === 'SPECIES' && SPECIES.length > 0 && (
          <>
            <Text variant="h3" style={styles.question}>
              What kind of animal is it?
            </Text>
            <View style={styles.speciesGrid}>
              {SPECIES.map((s) => {
                const active = speciesKey === s.key;
                return (
                  <Pressable
                    key={s.id}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={s.name}
                    onPress={() => {
                      setSpeciesKey(s.key);
                      setBreedId(null);
                    }}
                    style={[
                      styles.speciesTile,
                      active
                        ? {
                            borderColor: theme.colors.actionPrimary,
                            backgroundColor: theme.colors.actionPrimaryTint,
                          }
                        : { borderColor: theme.colors.border },
                    ]}
                  >
                    <SpeciesIcon
                      speciesKey={s.key}
                      size={26}
                      color={active ? theme.colors.actionPrimary : theme.colors.textSecondary}
                    />
                    <Text
                      variant="captionMedium"
                      style={{
                        color: active
                          ? theme.colors.actionPrimary
                          : theme.colors.textPrimary,
                      }}
                    >
                      {s.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {species !== null && (
              <>
                <Text variant="h3" style={styles.question}>
                  Breed
                </Text>
                <View style={styles.chipWrap}>
                  {breeds.map((b) => {
                    const active = breedId === b.id;
                    return (
                      <Pressable
                        key={b.id}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: active }}
                        onPress={() => setBreedId(b.id)}
                        style={[
                          styles.chip,
                          active
                            ? {
                                borderColor: theme.colors.actionPrimary,
                                backgroundColor: theme.colors.actionPrimaryTint,
                              }
                            : { borderColor: theme.colors.border },
                        ]}
                      >
                        <Text
                          variant="captionMedium"
                          style={{
                            color: active
                              ? theme.colors.actionPrimary
                              : theme.colors.textSecondary,
                          }}
                        >
                          {b.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text variant="h3" style={styles.question}>
                  Sex
                </Text>
                <View style={styles.chipWrap}>
                  {(
                    [
                      [AnimalSex.FEMALE, 'Female'],
                      [AnimalSex.MALE, 'Male'],
                      [
                        AnimalSex.CASTRATED_MALE,
                        speciesKey === 'CATTLE'
                          ? 'Steer'
                          : speciesKey === 'GOAT' || speciesKey === 'SHEEP'
                            ? 'Wether'
                            : 'Gelding',
                      ],
                    ] as const
                  ).map(([value, label]) => {
                    const active = sex === value;
                    return (
                      <Pressable
                        key={value}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: active }}
                        onPress={() => setSex(value)}
                        style={[
                          styles.chip,
                          active
                            ? {
                                borderColor: theme.colors.actionPrimary,
                                backgroundColor: theme.colors.actionPrimaryTint,
                              }
                            : { borderColor: theme.colors.border },
                        ]}
                      >
                        <Text
                          variant="captionMedium"
                          style={{
                            color: active
                              ? theme.colors.actionPrimary
                              : theme.colors.textSecondary,
                          }}
                        >
                          {label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}
          </>
        )}

        {step === 'DETAILS' && (
          <View style={styles.form}>
            <Input
              label="Age in months"
              placeholder="36"
              keyboardType="number-pad"
              value={ageMonths}
              onChangeText={setAgeMonths}
              hint="An estimate from dentition is fine — few animals have birth records."
              {...(ageMonths !== '' && !ageValid
                ? { error: 'Enter an age between 1 and 400 months' }
                : {})}
            />
            <Input
              label="Weight in kg (optional)"
              placeholder="320"
              keyboardType="number-pad"
              value={weightKg}
              onChangeText={setWeightKg}
              {...(!weightValid ? { error: 'Enter a weight under 1500 kg' } : {})}
            />
            <Input
              label="Colour and markings"
              placeholder="Fawn with white belly"
              value={colour}
              onChangeText={setColour}
            />
            <Input
              label="Distinguishing features (optional)"
              placeholder="Notch on left ear"
              value={marks}
              onChangeText={setMarks}
              hint="Anything that helps identify this animal if the tag is lost."
            />
          </View>
        )}

        {step === 'PLACE' && (
          <>
            <Text variant="h3" style={styles.question}>
              Where is this animal kept?
            </Text>
            <View style={styles.chipWrap}>
              {WARDS.map((w) => {
                const active = wardId === w.id;
                return (
                  <Pressable
                    key={w.id}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    onPress={() => setWardId(w.id)}
                    style={[
                      styles.chip,
                      active
                        ? {
                            borderColor: theme.colors.actionPrimary,
                            backgroundColor: theme.colors.actionPrimaryTint,
                          }
                        : { borderColor: theme.colors.border },
                    ]}
                  >
                    <Text
                      variant="captionMedium"
                      style={{
                        color: active
                          ? theme.colors.actionPrimary
                          : theme.colors.textSecondary,
                      }}
                    >
                      {w.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.note}>
              <Ionicons name="camera-outline" size={15} color={theme.colors.textMuted} />
              <Text variant="caption" color="secondary" style={styles.noteText}>
                Photographs — including the mandatory muzzle shot for cattle — and GPS capture
                are added in phase 3. The record is created without them for now.
              </Text>
            </View>
          </>
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + theme.spacing.md }]}>
        {/* Registration now crosses the network, so it can fail for reasons the
            user needs to see — offline, or a rule the server enforces. */}
        {register.error != null && (
          <Text variant="caption" color="danger" style={styles.footerError}>
            {register.error instanceof Error
              ? register.error.message
              : 'Could not register this animal. Please try again.'}
          </Text>
        )}
        <Button
          label={step === 'PLACE' ? 'Register animal' : 'Continue'}
          icon={step === 'PLACE' ? 'checkmark' : undefined}
          disabled={!canContinue}
          loading={register.isPending}
          onPress={goNext}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.colors.background },
    progress: {
      flexDirection: 'row',
      gap: theme.spacing.xs,
      paddingHorizontal: theme.screenPadding,
      paddingTop: theme.spacing.md,
    },
    progressBar: { flex: 1, height: 3, borderRadius: 2 },
    content: {
      padding: theme.screenPadding,
      paddingBottom: theme.spacing.xxxl,
    },
    question: { marginTop: theme.spacing.lg, marginBottom: theme.spacing.sm },
    speciesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
    speciesTile: {
      width: '31%',
      flexGrow: 1,
      // Fixed height, not aspectRatio: the last row grows wider to fill the
      // gap, and with an aspect ratio that made those tiles noticeably taller
      // than the first row.
      height: 84,
      borderRadius: theme.radius.lg,
      borderWidth: 1.5,
      backgroundColor: theme.colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.xs,
    },
    chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.xs + 2 },
    chip: {
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radius.pill,
      borderWidth: 1.5,
      backgroundColor: theme.colors.surface,
    },
    form: { gap: theme.spacing.lg, marginTop: theme.spacing.md },
    note: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.xl,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.surfaceSelected,
    },
    noteText: { flex: 1 },
    footer: {
      paddingHorizontal: theme.screenPadding,
      paddingTop: theme.spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border,
      backgroundColor: theme.colors.surface,
    },
    footerError: { marginBottom: theme.spacing.sm },
    loadingReference: {
      alignItems: 'center',
      gap: theme.spacing.sm,
      paddingVertical: theme.spacing.xxl,
    },
    doneContent: { padding: theme.screenPadding, alignItems: 'center' },
    doneIcon: {
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: theme.colors.success,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: theme.spacing.xl,
      marginBottom: theme.spacing.lg,
    },
    doneBody: { marginTop: theme.spacing.sm },
    qrCard: {
      alignItems: 'center',
      gap: theme.spacing.xs,
      padding: theme.spacing.lg,
      marginTop: theme.spacing.xl,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
      alignSelf: 'stretch',
    },
    qrFrame: {
      padding: theme.spacing.sm,
      borderRadius: theme.radius.md,
      borderWidth: 2,
      borderColor: theme.colors.accent,
      marginBottom: theme.spacing.xs,
    },
    doneActions: {
      alignSelf: 'stretch',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.xxl,
    },
  });
