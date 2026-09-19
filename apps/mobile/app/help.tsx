/**
 * Help and support.
 *
 * Written for someone standing in a field with a goat, not for someone reading
 * a manual. Each guide is the sequence of taps that gets one job done, in the
 * order the app enforces them — so it cannot drift from what the buttons
 * actually allow.
 *
 * Role-aware, because the commonest support question is "where is the button",
 * and the answer depends on who is asking. A farmer does not need the abattoir
 * steps and a processor does not need registration.
 *
 * No FAQ of invented questions. The entries here are the things that have
 * actually confused people using it: why an animal will not list, why Intake is
 * empty, why a payment says it failed.
 */

import { Card } from '@/components/ui/Card';
import { ScreenHeader } from '@/components/ui/ListKit';
import { Text } from '@/components/ui/Text';
import { useProfile } from '@/stores/session';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import { UserRole, type Theme } from '@bura/core';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';

interface Guide {
  readonly icon: keyof typeof Ionicons.glyphMap;
  readonly title: string;
  readonly steps: readonly string[];
}

/** The county desk. One number, because a list nobody maintains goes stale. */
const COUNTY_PHONE = '+254700000000';

const COMMON: readonly Guide[] = [
  {
    icon: 'qr-code-outline',
    title: 'Check an animal against its tag',
    steps: [
      'Tap Scan and point the camera at the QR code on the ear tag.',
      'The record opens: species, age, who owns it, and every inspection it has had.',
      'If the tag does not scan, open Market or your own list and search the code printed on it.',
    ],
  },
  {
    icon: 'notifications-outline',
    title: 'Keep up with what is happening',
    steps: [
      'The bell at the top of the home screen shows anything new.',
      'Offers, inspections and payments appear there the moment they happen.',
      'Pull down on any list to refresh it by hand.',
    ],
  },
];

const BY_ROLE: Readonly<Record<string, readonly Guide[]>> = {
  [UserRole.FARMER]: [
    {
      icon: 'add-circle-outline',
      title: 'Register an animal',
      steps: [
        'Home, then Register animal.',
        'Choose the species and breed, and give the age, weight and colour.',
        'It is saved with a code of its own, and a veterinary officer is asked to inspect it.',
      ],
    },
    {
      icon: 'pricetag-outline',
      title: 'Sell an animal',
      steps: [
        'A veterinary officer must clear it first. Until then it cannot be listed.',
        'Open the animal, tap List for sale, and name your asking price.',
        'Buyers make offers. You can accept, refuse, or name a different price.',
      ],
    },
    {
      icon: 'cash-outline',
      title: 'Finish a sale',
      steps: [
        'Sales, then the Sales tab beside Offers.',
        'When the money reaches you, tap I have been paid.',
        'Then tap Hand the animal over when the buyer collects it.',
        'The buyer confirms it arrived, and the sale closes.',
      ],
    },
  ],
  [UserRole.TRADER]: [
    {
      icon: 'storefront-outline',
      title: 'Buy an animal',
      steps: [
        'Market shows the livestock farmers are offering. Tap one to see its full history.',
        'Tap Make an offer and name your price.',
        'The seller may accept, refuse, or come back with a different figure — which you can accept or counter again.',
      ],
    },
    {
      icon: 'phone-portrait-outline',
      title: 'Pay and collect',
      steps: [
        'Purchases shows every sale you have agreed.',
        'Tap Pay by M-Pesa and enter the number to be prompted on.',
        'Once the seller hands the animal over, tap Confirm I have received it.',
      ],
    },
    {
      icon: 'cube-outline',
      title: 'Sell stock on',
      steps: [
        'My stock lists what you are holding.',
        'Tap Offer to an abattoir and set your price — the margin is yours.',
        'Only a processing facility buys from a trader, and an animal you have not confirmed receiving cannot be offered on.',
      ],
    },
  ],
  [UserRole.VET_OFFICER]: [
    {
      icon: 'clipboard-outline',
      title: 'Clear an animal for sale',
      steps: [
        'Inspections, then On the farm.',
        'Open the animal and record your decision.',
        'Passing it lets the owner list it. Refusing it flags the animal and keeps it out of trade.',
      ],
    },
    {
      icon: 'medkit-outline',
      title: 'Inspect at an abattoir',
      steps: [
        'Inspections, then At the abattoir.',
        'Ante mortem is before slaughter; post mortem is on the carcass.',
        'Nothing can be slaughtered or turned into meat until you have passed it.',
        'Give a reason on any refusal — it is the record that answers why.',
      ],
    },
  ],
  [UserRole.PROCESSOR]: [
    {
      icon: 'storefront-outline',
      title: 'Buy livestock',
      steps: [
        'Market shows the livestock traders are offering. Tap one to see its full history.',
        'Make an offer, agree a price, and pay from Purchases.',
        'Confirm it has arrived when it reaches your gate.',
      ],
    },
    {
      icon: 'enter-outline',
      title: 'Book an animal in',
      steps: [
        'Receive shows what you own but have not booked in.',
        'An animal only appears once the seller has been paid and has handed it over.',
        'Booking it in asks a veterinary officer for an ante-mortem inspection.',
      ],
    },
    {
      icon: 'construct-outline',
      title: 'Process a carcass',
      steps: [
        'Processing shows everything on the floor and what each is waiting for.',
        'After the vet passes it, record the slaughter with the carcass weight.',
        'The vet inspects again, and then you can create batches.',
        'Batches are reached from the home screen; each carries a code back to the animal.',
      ],
    },
  ],
  [UserRole.ADMIN]: [
    {
      icon: 'people-outline',
      title: 'Suspend or restore an account',
      steps: [
        'Accounts, then open the person.',
        'Suspend or Deactivate stops them using the app; Reactivate lets them back in.',
        'The person is told, and their records are kept either way.',
      ],
    },
    {
      icon: 'albums-outline',
      title: 'Watch the county',
      steps: [
        'Home shows where the chain has stalled: animals waiting on a vet, carcasses waiting at abattoirs.',
        'Each row opens the list behind it.',
      ],
    },
  ],
};

const SNAGS: readonly { question: string; answer: string }[] = [
  {
    question: 'Why can I not list my animal?',
    answer:
      'A veterinary officer has to clear it first. If it was refused, it stays flagged and cannot be sold at all — ask the officer who inspected it.',
  },
  {
    question: 'Why is my Intake empty when I have bought an animal?',
    answer:
      'Buying is not the same as receiving. The seller must be paid and must hand the animal over, and you confirm it arrived. Until then it shows under "Bought, not yet delivered".',
  },
  {
    question: 'The M-Pesa prompt never came.',
    answer:
      'Check that the number you entered is the one holding the M-Pesa account, and that the handset has signal. If the request timed out or was cancelled, send it again — nothing is lost. If the buyer settled another way, the payment can be recorded by hand from the same screen.',
  },
  {
    question: 'Someone offered on my animal but I cannot accept it.',
    answer:
      'You have already accepted another offer on the same animal. An animal can only be sold once, so the rest are closed automatically.',
  },
  {
    question: 'The app says my animal is already sold.',
    answer:
      'Another buyer got there first. Marketplace rows are marked SOLD once the seller has agreed a price with somebody.',
  },
];

export default function Help() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const profile = useProfile();

  const [open, setOpen] = useState<string | null>(null);

  const guides = [...(BY_ROLE[profile?.role ?? ''] ?? []), ...COMMON];

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Help and support"
        subtitle="How to get things done"
        onBack={() => router.back()}
      />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text variant="label" color="muted" style={styles.sectionTitle}>
          Guides
        </Text>

        {guides.map((guide) => (
          <Card key={guide.title} style={styles.card}>
            <View style={styles.guideHead}>
              <View style={[styles.iconWell, { backgroundColor: theme.colors.successTint }]}>
                <Ionicons name={guide.icon} size={16} color={theme.colors.success} />
              </View>
              <Text variant="bodyLarge" style={styles.guideTitle}>
                {guide.title}
              </Text>
            </View>

            {guide.steps.map((step, index) => (
              <View key={step} style={styles.step}>
                <View style={[styles.stepNumber, { backgroundColor: theme.colors.background }]}>
                  <Text variant="micro" color="muted">
                    {index + 1}
                  </Text>
                </View>
                <Text variant="body" color="secondary" style={styles.stepText}>
                  {step}
                </Text>
              </View>
            ))}
          </Card>
        ))}

        <Text variant="label" color="muted" style={styles.sectionTitle}>
          When something will not work
        </Text>

        <Card style={styles.card}>
          {SNAGS.map((snag, index) => (
            <Pressable
              key={snag.question}
              onPress={() => setOpen(open === snag.question ? null : snag.question)}
              style={[styles.snag, index > 0 && styles.divided]}
              accessibilityRole="button"
            >
              <View style={styles.snagHead}>
                <Text variant="bodyMedium" style={styles.snagQuestion}>
                  {snag.question}
                </Text>
                <Ionicons
                  name={open === snag.question ? 'chevron-up' : 'chevron-down'}
                  size={16}
                  color={theme.colors.textMuted}
                />
              </View>
              {open === snag.question && (
                <Text variant="body" color="secondary" style={styles.snagAnswer}>
                  {snag.answer}
                </Text>
              )}
            </Pressable>
          ))}
        </Card>

        <Text variant="label" color="muted" style={styles.sectionTitle}>
          Still stuck
        </Text>

        <Card style={styles.card}>
          <Text variant="body" color="secondary">
            The county livestock office can see every record and can help with anything the
            app refuses to do.
          </Text>
          <Pressable
            onPress={() => void Linking.openURL(`tel:${COUNTY_PHONE}`)}
            style={styles.contact}
            accessibilityRole="button"
            accessibilityLabel={`Call the county office on ${COUNTY_PHONE}`}
          >
            <Ionicons name="call-outline" size={16} color={theme.colors.actionPrimary} />
            <Text variant="bodyMedium" style={{ color: theme.colors.actionPrimary }}>
              {COUNTY_PHONE}
            </Text>
          </Pressable>
          <Text variant="caption" color="muted">
            Bura, Tana River County
          </Text>
        </Card>
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.colors.background },
    content: { padding: theme.screenPadding, paddingBottom: theme.spacing.xxxl },
    sectionTitle: { marginTop: theme.spacing.lg, marginBottom: theme.spacing.sm },
    card: { marginBottom: theme.spacing.md },
    guideHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      marginBottom: theme.spacing.md,
    },
    iconWell: {
      width: 32,
      height: 32,
      borderRadius: theme.radius.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    guideTitle: { flex: 1 },
    step: { flexDirection: 'row', gap: theme.spacing.sm, marginBottom: theme.spacing.sm },
    stepNumber: {
      width: 20,
      height: 20,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 2,
    },
    stepText: { flex: 1 },
    snag: { paddingVertical: theme.spacing.md },
    divided: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border,
    },
    snagHead: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
    snagQuestion: { flex: 1 },
    snagAnswer: { marginTop: theme.spacing.sm },
    contact: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.md,
      marginBottom: theme.spacing.xs,
    },
  });
