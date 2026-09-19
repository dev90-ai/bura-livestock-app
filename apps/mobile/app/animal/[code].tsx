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
import {
  useMakeOffer,
  useOffersFor,
  useRespondToOffer,
  useWithdrawOffer,
} from '@/features/trading/useTrading';
import { useReceiveAnimal } from '@/features/processing/useProcessing';
import { AmountDialog } from '@/components/trading/AmountDialog';
import { OfferCard } from '@/components/trading/OfferCard';
import type { OfferRow } from '@/api/trading';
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
  animalStatusPresentation,
  AnimalStatus,
  UserRole,
  VERIFICATION_STATUS_PRESENTATION,
  VerificationStatus,
  buildQrPayload,
  type Theme,
} from '@bura/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

export default function AnimalDetail() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const { code } = useLocalSearchParams<{ code: string }>();

  const profile = useProfile();
  const { data: animal, isLoading } = useAnimalByCode(code ?? '');
  const { data: negotiation = [] } = useOffersFor(animal?.id);
  const verify = useVerifyAnimal();
  const listing = useSetListing();

  /*
   * Which verdict is in flight, if either.
   *
   * Verify and Reject are one mutation, so `isPending` is true for both while
   * either runs and a vet who tapped Verify watched Reject spin as well --
   * which, on a screen where the two mean opposite things, reads as though the
   * app is doing both. The mutation already carries what it was called with;
   * this asks it rather than keeping a second copy of the answer in state.
   */
  const verdictInFlight = verify.isPending ? (verify.variables?.passed ?? null) : null;
  const makeOffer = useMakeOffer();
  const respond = useRespondToOffer();
  const withdraw = useWithdrawOffer();
  const receive = useReceiveAnimal();

  // Which dialog is open, if any. One piece of state rather than three
  // booleans: they are mutually exclusive, and three booleans permit states
  // that are not.
  const [dialog, setDialog] = useState<'OFFER' | 'COUNTER' | 'PRICE' | null>(null);
  const [counterTarget, setCounterTarget] = useState<OfferRow | null>(null);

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
  /*
   * Who may put this on the marketplace.
   *
   * A farmer lists what they raised; a trader lists what they bought, once,
   * onward to an abattoir. A processor never lists — they buy to slaughter,
   * not to deal, and letting them sell leaves the trader with no job.
   */
  const canList =
    isOwner &&
    (profile?.role === UserRole.FARMER || profile?.role === UserRole.TRADER);
  const listed =
    animal.status === AnimalStatus.AVAILABLE_FOR_SALE ||
    animal.status === AnimalStatus.OFFER_PENDING;

  // Traders and processors buy; farmers and vets do not. The backend refuses
  // anyone else, so this only decides whether the button is worth showing.
  const isBuyerRole =
    profile?.role === UserRole.TRADER || profile?.role === UserRole.PROCESSOR;
  /*
   * An animal already in a trader's hands has had its one move sideways, so
   * only an abattoir can buy it now. That refuses trader-to-trader without
   * needing a rule of its own.
   */
  const sellerIsTrader = animal.ownerRole === UserRole.TRADER;
  const mayBuyFromThisSeller =
    !sellerIsTrader || profile?.role === UserRole.PROCESSOR;

  // An animal whose sale is agreed is still visible — a buyer deciding whether
  // to wait wants to see it — but it takes no more offers.
  const canBid =
    isBuyerRole &&
    !isOwner &&
    listed &&
    verified &&
    !animal.saleAgreed &&
    mayBuyFromThisSeller;

  /** The caller's own offer still in play, if they have one. */
  const myLiveOffer = negotiation.find(
    (o) =>
      o.buyerId === profile?.id && (o.status === 'PENDING' || o.status === 'COUNTERED'),
  );

  // A processor books in stock it has bought. SOLD is the state an animal is
  // left in by a completed transfer.
  const canReceive =
    profile?.role === UserRole.PROCESSOR &&
    isOwner &&
    (animal.status === AnimalStatus.SOLD ||
      animal.status === AnimalStatus.IN_TRANSIT ||
      animal.status === AnimalStatus.VERIFIED);

  const fail = (error: unknown) => {
    Alert.alert('Could not do that', error instanceof Error ? error.message : String(error));
  };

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
            // The officer's name used to be hardcoded here, so every animal in
            // the county claimed to have been seen by the same vet.
            when:
              animal.verifiedAt === null
                ? 'Cleared for sale'
                : new Date(animal.verifiedAt).toLocaleDateString('en-KE'),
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
            <StatusPill presentation={animalStatusPresentation(animal.status, animal.saleAgreed)} />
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
                loading={verdictInFlight === true}
                disabled={verify.isPending}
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
                loading={verdictInFlight === false}
                disabled={verify.isPending}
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

          {canList && (
            <>
              <Button
                label={listed ? 'Remove from marketplace' : 'List for sale'}
                icon="pricetag"
                variant={listed ? 'secondary' : 'primary'}
                loading={listing.isPending}
                disabled={!verified && !listed}
                onPress={() => {
                  // Unlisting needs no price; listing asks for one. The app
                  // used to guess a figure from the animal's weight and put it
                  // on the marketplace as if the farmer had set it.
                  if (listed) {
                    listing.mutate({ animalId: animal.id, list: false, askingPrice: null });
                  } else {
                    setDialog('PRICE');
                  }
                }}
              />
              {!verified && (
                <Text variant="caption" color="warning" align="center">
                  This animal must be verified by a veterinary officer before it can be listed.
                </Text>
              )}
            </>
          )}

          {canBid && (
            <>
              <Button
                label={myLiveOffer === undefined ? 'Make an offer' : 'Change my offer'}
                icon="cash-outline"
                loading={makeOffer.isPending}
                onPress={() => setDialog('OFFER')}
              />
              <Text variant="caption" color="muted" align="center">
                {animal.askingPrice === null
                  ? 'The seller has not named a price.'
                  : `The seller is asking KSh ${animal.askingPrice.toLocaleString()}.`}
              </Text>
            </>
          )}

          {isBuyerRole && !isOwner && listed && verified && animal.saleAgreed && (
            <Text variant="caption" color="warning" align="center">
              This animal is already sold. The seller has accepted another offer.
            </Text>
          )}

          {isBuyerRole && !isOwner && listed && verified && !animal.saleAgreed &&
            !mayBuyFromThisSeller && (
              <Text variant="caption" color="muted" align="center">
                This animal is already with a trader. Only a processing facility can buy it
                now.
              </Text>
            )}

          {canReceive && (
            <Button
              label="Receive at my facility"
              icon="cube-outline"
              variant="processing"
              loading={receive.isPending}
              onPress={() =>
                Alert.alert(
                  'Receive this animal?',
                  `${animal.code} will be booked in at your facility and a veterinary officer will be asked for an ante-mortem inspection.`,
                  [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Receive',
                      onPress: () =>
                        receive.mutate(
                          { animalId: animal.id, notes: null },
                          { onError: fail },
                        ),
                    },
                  ],
                )
              }
            />
          )}
        </View>

        {/* The negotiation, for the two people party to it. Row level security
            returns nothing to anybody else, so this section simply does not
            appear for them. */}
        {negotiation.length > 0 && (
          <View style={styles.negotiation}>
            <Text variant="label" color="muted">
              Offers
            </Text>
            {negotiation.map((offer) => (
              <OfferCard
                key={offer.id}
                offer={offer}
                viewerId={profile?.id ?? null}
                busy={respond.isPending || withdraw.isPending}
                onAccept={(o) =>
                  respond.mutate(
                    { offerId: o.id, action: 'ACCEPT', amount: null, message: null },
                    { onError: fail },
                  )
                }
                onReject={(o) =>
                  respond.mutate(
                    { offerId: o.id, action: 'REJECT', amount: null, message: null },
                    { onError: fail },
                  )
                }
                onCounter={(o) => {
                  setCounterTarget(o);
                  setDialog('COUNTER');
                }}
                onWithdraw={(o) => withdraw.mutate(o.id, { onError: fail })}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <AmountDialog
        visible={dialog === 'PRICE'}
        title="Set your asking price"
        description={`What are you asking for ${animal.code}? Traders will see this on the marketplace.`}
        confirmLabel="List for sale"
        initialAmount={animal.askingPrice}
        busy={listing.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={(amount) =>
          listing.mutate(
            { animalId: animal.id, list: true, askingPrice: amount },
            { onSuccess: () => setDialog(null), onError: (error) => { setDialog(null); fail(error); } },
          )
        }
      />

      <AmountDialog
        visible={dialog === 'OFFER'}
        title="Make an offer"
        description={`Name what you will pay for ${animal.code}. The seller can accept, reject, or come back with a different figure.`}
        reference={
          animal.askingPrice === null
            ? undefined
            : `Asking price: KSh ${animal.askingPrice.toLocaleString()}`
        }
        confirmLabel="Send offer"
        initialAmount={myLiveOffer?.amount ?? animal.askingPrice}
        busy={makeOffer.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={(amount, message) =>
          makeOffer.mutate(
            { animalId: animal.id, amount, message },
            { onSuccess: () => setDialog(null), onError: (error) => { setDialog(null); fail(error); } },
          )
        }
      />

      <AmountDialog
        visible={dialog === 'COUNTER'}
        title="Counter this offer"
        confirmLabel="Send counter"
        initialAmount={counterTarget?.amount ?? null}
        busy={respond.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={(amount, message) => {
          if (counterTarget === null) return;
          respond.mutate(
            { offerId: counterTarget.id, action: 'COUNTER', amount, message },
            { onSuccess: () => setDialog(null), onError: (error) => { setDialog(null); fail(error); } },
          );
        }}
      />
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.colors.background },
    loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    content: { padding: theme.screenPadding, paddingBottom: theme.spacing.xxxl },
    negotiation: { marginTop: theme.spacing.xl, gap: theme.spacing.sm },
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
