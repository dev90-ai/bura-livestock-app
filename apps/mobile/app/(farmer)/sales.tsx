/**
 * Farmer — offers received and sales in progress.
 *
 * The seller's half of the trade, mirroring the trader's screen. A farmer
 * arrives here because somebody has offered money for an animal, so the offers
 * awaiting a reply come first and everything else is secondary.
 *
 * The two acts that finish a sale live here too: saying the money arrived, and
 * handing the animal over. Both are the seller's, and in that order, because
 * cash on collection means the platform never sees the payment itself.
 */

import { AmountDialog } from '@/components/trading/AmountDialog';
import { OfferCard } from '@/components/trading/OfferCard';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { FilterChips, ScreenHeader } from '@/components/ui/ListKit';
import { StatusPill } from '@/components/ui/StatusPill';
import { Text } from '@/components/ui/Text';
import {
  nextStepFor,
  useConfirmPayment,
  useMyTransactions,
  useOffersToAnswer,
  useRespondToOffer,
  useTransferOwnership,
} from '@/features/trading/useTrading';
import { useProfile } from '@/stores/session';
import { useThemedStyles } from '@/theme/ThemeProvider';
import type { OfferRow, TransactionRow } from '@/api/trading';
import {
  TRANSACTION_STATUS_PRESENTATION,
  type TransactionStatus,
  type Theme,
} from '@bura/core';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, FlatList, RefreshControl, StyleSheet, View } from 'react-native';

type Tab = 'OFFERS' | 'SALES';

export default function FarmerSales() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const profile = useProfile();

  const [tab, setTab] = useState<Tab>('OFFERS');
  const [countering, setCountering] = useState<OfferRow | null>(null);

  const offers = useOffersToAnswer();
  const sales = useMyTransactions();

  const respond = useRespondToOffer();
  const confirmPayment = useConfirmPayment();
  const transfer = useTransferOwnership();

  const toAnswer = offers.data ?? [];
  const mySales = useMemo(
    () => (sales.data ?? []).filter((t) => t.sellerId === profile?.id),
    [sales.data, profile?.id],
  );

  const busy = respond.isPending || confirmPayment.isPending || transfer.isPending;

  const fail = (error: unknown) => {
    Alert.alert('Could not do that', error instanceof Error ? error.message : String(error));
  };

  const answer = (offer: OfferRow, action: 'ACCEPT' | 'REJECT') => {
    const verb = action === 'ACCEPT' ? 'Accept' : 'Reject';
    Alert.alert(
      `${verb} this offer?`,
      action === 'ACCEPT'
        ? `You will be agreeing to sell ${offer.animalCode} for KSh ${offer.amount.toLocaleString()}. Any other offer on this animal is cancelled.`
        : `The offer of KSh ${offer.amount.toLocaleString()} on ${offer.animalCode} will be turned down.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: verb,
          style: action === 'REJECT' ? 'destructive' : 'default',
          onPress: () =>
            respond.mutate(
              { offerId: offer.id, action, amount: null, message: null },
              { onError: fail },
            ),
        },
      ],
    );
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Sales"
        subtitle={
          toAnswer.length === 0
            ? 'No offers waiting on you'
            : `${toAnswer.length} offer${toAnswer.length === 1 ? '' : 's'} waiting on you`
        }
      />

      <View style={styles.controls}>
        <FilterChips
          selected={tab}
          onSelect={setTab}
          options={[
            { value: 'OFFERS', label: 'Offers', count: toAnswer.length },
            { value: 'SALES', label: 'Sales', count: mySales.length },
          ]}
        />
      </View>

      {tab === 'OFFERS' ? (
        <FlatList
          data={toAnswer}
          keyExtractor={(o) => o.id}
          contentContainerStyle={toAnswer.length === 0 ? styles.emptyWrap : styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={offers.isRefetching}
              onRefresh={() => void offers.refetch()}
            />
          }
          renderItem={({ item }) => (
            <OfferCard
              offer={item}
              viewerId={profile?.id ?? null}
              busy={busy}
              onAccept={(o) => answer(o, 'ACCEPT')}
              onReject={(o) => answer(o, 'REJECT')}
              onCounter={setCountering}
              onPress={(o) => router.push(`/animal/${o.animalCode}`)}
            />
          )}
          ListEmptyComponent={
            <EmptyState
              icon="mail-open-outline"
              title="No offers yet"
              description="List a verified animal on the marketplace and traders will be able to make you an offer. Offers appear here the moment they arrive."
              actionLabel="See my livestock"
              onAction={() => router.push('/(farmer)/livestock')}
            />
          }
        />
      ) : (
        <FlatList
          data={mySales}
          keyExtractor={(t) => t.id}
          contentContainerStyle={mySales.length === 0 ? styles.emptyWrap : styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={sales.isRefetching}
              onRefresh={() => void sales.refetch()}
            />
          }
          renderItem={({ item }) => (
            <SaleCard
              sale={item}
              viewerId={profile?.id ?? null}
              busy={busy}
              onConfirmPayment={() =>
                Alert.alert(
                  'Confirm you have been paid',
                  `Only do this once you have received KSh ${item.agreedPrice.toLocaleString()} for ${item.animalCode}. It cannot be undone.`,
                  [
                    { text: 'Not yet', style: 'cancel' },
                    {
                      text: 'I have been paid',
                      onPress: () => confirmPayment.mutate(item.id, { onError: fail }),
                    },
                  ],
                )
              }
              onTransfer={() =>
                Alert.alert(
                  'Hand the animal over?',
                  `${item.animalCode} will be transferred to ${item.buyerName ?? 'the buyer'} and will no longer be in your herd.`,
                  [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Hand over',
                      onPress: () => transfer.mutate(item.id, { onError: fail }),
                    },
                  ],
                )
              }
              onPress={() => router.push(`/animal/${item.animalCode}`)}
            />
          )}
          ListEmptyComponent={
            <EmptyState
              icon="cash-outline"
              title="No sales yet"
              description="When you accept an offer it becomes a sale, and the steps to finish it appear here."
            />
          }
        />
      )}

      <AmountDialog
        visible={countering !== null}
        title="Name your price"
        description={
          countering === null
            ? undefined
            : `${countering.buyerName ?? 'A buyer'} offered KSh ${countering.amount.toLocaleString()} for ${countering.animalCode}.`
        }
        confirmLabel="Send counter"
        initialAmount={countering?.amount ?? null}
        busy={respond.isPending}
        onCancel={() => setCountering(null)}
        onConfirm={(amount, message) => {
          if (countering === null) return;
          respond.mutate(
            { offerId: countering.id, action: 'COUNTER', amount, message },
            {
              onSuccess: () => setCountering(null),
              onError: (error) => {
                setCountering(null);
                fail(error);
              },
            },
          );
        }}
      />
    </View>
  );
}

/** One sale, with the seller's outstanding act on it as a button. */
function SaleCard({
  sale,
  viewerId,
  busy,
  onConfirmPayment,
  onTransfer,
  onPress,
}: {
  sale: TransactionRow;
  viewerId: string | null;
  busy: boolean;
  onConfirmPayment: () => void;
  onTransfer: () => void;
  onPress: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  const step = nextStepFor(sale, viewerId);

  return (
    <Card style={styles.card} onPress={onPress}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text variant="bodyLarge">{sale.animalCode}</Text>
          <Text variant="caption" color="muted">
            to {sale.buyerName ?? 'the buyer'}
          </Text>
        </View>
        <StatusPill
          presentation={TRANSACTION_STATUS_PRESENTATION[sale.status as TransactionStatus]}
          size="small"
        />
      </View>

      <Text variant="h3" style={styles.amount}>
        KSh {sale.agreedPrice.toLocaleString()}
      </Text>

      {step.action === 'CONFIRM_PAYMENT' ? (
        <Button
          label="I have been paid"
          size="medium"
          icon="cash-outline"
          onPress={onConfirmPayment}
          disabled={busy}
          style={styles.action}
        />
      ) : step.action === 'TRANSFER' ? (
        <Button
          label="Hand the animal over"
          size="medium"
          icon="swap-horizontal"
          onPress={onTransfer}
          disabled={busy}
          style={styles.action}
        />
      ) : (
        <Text variant="caption" color="muted" style={styles.action}>
          {step.label}
        </Text>
      )}
    </Card>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.colors.background },
    controls: {
      paddingHorizontal: theme.screenPadding,
      paddingTop: theme.spacing.sm,
      backgroundColor: theme.colors.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border,
    },
    listContent: { padding: theme.screenPadding },
    emptyWrap: { flexGrow: 1 },
    card: { marginBottom: theme.spacing.md },
    header: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.sm },
    headerText: { flex: 1 },
    amount: { marginTop: theme.spacing.sm },
    action: { marginTop: theme.spacing.md },
  });
