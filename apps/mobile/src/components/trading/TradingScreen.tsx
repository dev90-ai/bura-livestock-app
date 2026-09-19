/**
 * Offers and purchases, shared by every role that buys.
 *
 * The buyer half of a trade: every offer this account has made and where it
 * stands, and every sale that came out of one. Traders and processors do the
 * same things here — bid, answer a counter, withdraw, pay — so they share the
 * screen rather than keeping two copies that drift.
 *
 * Two tabs rather than two screens, because they are the same story at
 * different stages: an offer becomes a purchase. Somebody checking "where is
 * my money" should not have to remember which tab that lives under.
 *
 * Answering a counter-offer happens here too. When a seller counters, the row
 * comes back into this list with Accept, Counter and Reject on it, so the
 * haggling runs from one place for the buyer.
 */

import { AmountDialog } from '@/components/trading/AmountDialog';
import { PayDialog } from '@/components/payments/PayDialog';
import { OfferCard } from '@/components/trading/OfferCard';
import { SaleCard } from '@/components/trading/SaleCard';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { FilterChips, ScreenHeader } from '@/components/ui/ListKit';
import { StatusPill } from '@/components/ui/StatusPill';
import { Text } from '@/components/ui/Text';
import {
  nextStepFor,
  useConfirmPayment,
  useConfirmReceipt,
  useMyOffers,
  useMyTransactions,
  useOffersToAnswer,
  useRespondToOffer,
  useTransferOwnership,
  useWithdrawOffer,
} from '@/features/trading/useTrading';
import { useProfile } from '@/stores/session';
import { useThemedStyles } from '@/theme/ThemeProvider';
import type { OfferRow, TransactionRow } from '@/api/trading';
import {
  TRANSACTION_STATUS_PRESENTATION,
  type TransactionStatus,
  type Theme,
  type Uuid,
} from '@bura/core';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, FlatList, RefreshControl, StyleSheet, View } from 'react-native';

type Tab = 'OFFERS' | 'PURCHASES' | 'OFFERS_IN' | 'SALES';

export interface TradingScreenProps {
  /** Where "browse the marketplace" should go for this role. */
  readonly marketRoute: '/(trader)/market' | '/(processor)/market';
  /**
   * Whether this role also sells.
   *
   * True for a trader, who buys from farms and sells on to abattoirs, and
   * false for a processing facility, where the chain ends. An empty Sales
   * tab on a processor would imply a hop that does not exist.
   */
  readonly selling?: boolean;
}

export function TradingScreen({ marketRoute, selling = false }: TradingScreenProps) {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const profile = useProfile();

  const [tab, setTab] = useState<Tab>('OFFERS');
  const [countering, setCountering] = useState<OfferRow | null>(null);
  const [paying, setPaying] = useState<TransactionRow | null>(null);

  const offers = useMyOffers();
  const sales = useMyTransactions();
  const inbound = useOffersToAnswer();

  const respond = useRespondToOffer();
  const withdraw = useWithdrawOffer();
  const confirmReceipt = useConfirmReceipt();
  const confirmPayment = useConfirmPayment();
  const transfer = useTransferOwnership();

  const myOffers = offers.data ?? [];
  const myPurchases = useMemo(
    () => (sales.data ?? []).filter((t) => t.buyerId === profile?.id),
    [sales.data, profile?.id],
  );

  const toAnswer = selling ? (inbound.data ?? []) : [];
  const mySales = useMemo(
    () => (selling ? (sales.data ?? []).filter((t) => t.sellerId === profile?.id) : []),
    [selling, sales.data, profile?.id],
  );

  // A superseded offer is noise once it has been replaced -- the trader raised
  // their own bid and does not need to see the earlier one in a list of
  // "my offers". It stays readable in the negotiation on the animal itself.
  const visibleOffers = useMemo(
    () => myOffers.filter((o) => o.status !== 'SUPERSEDED'),
    [myOffers],
  );

  const liveCount = visibleOffers.filter(
    (o) => o.status === 'PENDING' || o.status === 'COUNTERED',
  ).length;

  // An offer somebody made you is the one thing here that stalls if ignored.
  const waitingOnYou = toAnswer.length;

  const busy =
    respond.isPending ||
    withdraw.isPending ||
    confirmPayment.isPending ||
    transfer.isPending;

  const fail = (error: unknown) => {
    Alert.alert('Could not do that', error instanceof Error ? error.message : String(error));
  };

  const answer = (offer: OfferRow, action: 'ACCEPT' | 'REJECT') => {
    respond.mutate(
      { offerId: offer.id, action, amount: null, message: null },
      { onError: fail },
    );
  };

  /*
   * The same two words, asked for first.
   *
   * Answering an offer somebody made you is not the act of answering a
   * counter on your own bid: accepting sells the animal and cancels every
   * other offer on it, with no undo behind it.
   */
  const answerInbound = (offer: OfferRow, action: 'ACCEPT' | 'REJECT') => {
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
        title="My trading"
        subtitle={
          waitingOnYou > 0
            ? `${waitingOnYou} offer${waitingOnYou === 1 ? '' : 's'} waiting on you`
            : liveCount === 0
              ? 'No offers awaiting a reply'
              : `${liveCount} offer${liveCount === 1 ? '' : 's'} in play`
        }
      />

      <View style={styles.controls}>
        <FilterChips
          selected={tab}
          onSelect={setTab}
          options={[
            { value: 'OFFERS', label: 'My offers', count: visibleOffers.length },
            { value: 'PURCHASES', label: 'Purchases', count: myPurchases.length },
            ...(selling
              ? [
                  { value: 'OFFERS_IN' as const, label: 'Offers in', count: toAnswer.length },
                  { value: 'SALES' as const, label: 'Sales', count: mySales.length },
                ]
              : []),
          ]}
        />
      </View>

      {tab === 'OFFERS' ? (
        <FlatList
          data={visibleOffers}
          keyExtractor={(o) => o.id}
          contentContainerStyle={
            visibleOffers.length === 0 ? styles.emptyWrap : styles.listContent
          }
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
              onWithdraw={(o) =>
                Alert.alert('Withdraw this offer?', `Your offer on ${o.animalCode} will be cancelled.`, [
                  { text: 'Keep it', style: 'cancel' },
                  {
                    text: 'Withdraw',
                    style: 'destructive',
                    onPress: () => withdraw.mutate(o.id, { onError: fail }),
                  },
                ])
              }
              onPress={(o) => router.push(`/animal/${o.animalCode}`)}
            />
          )}
          ListEmptyComponent={
            <EmptyState
              icon="pricetags-outline"
              title="You have not made an offer yet"
              description="Open the marketplace, choose an animal and name your price. The seller can accept, reject or come back with a different figure."
              actionLabel="Browse the marketplace"
              onAction={() => router.push(marketRoute)}
            />
          }
        />
      ) : tab === 'PURCHASES' ? (
        <FlatList
          data={myPurchases}
          keyExtractor={(t) => t.id}
          contentContainerStyle={myPurchases.length === 0 ? styles.emptyWrap : styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={sales.isRefetching}
              onRefresh={() => void sales.refetch()}
            />
          }
          renderItem={({ item }) => (
            <PurchaseCard
              sale={item}
              viewerId={profile?.id ?? null}
              busy={confirmReceipt.isPending}
              onPay={() => setPaying(item)}
              onConfirmReceipt={() =>
                Alert.alert(
                  'Confirm you have the animal?',
                  `Only do this once ${item.animalCode} is physically with you. It closes the sale.`,
                  [
                    { text: 'Not yet', style: 'cancel' },
                    {
                      text: 'I have it',
                      onPress: () => confirmReceipt.mutate(item.id, { onError: fail }),
                    },
                  ],
                )
              }
              onPress={() => router.push(`/animal/${item.animalCode}`)}
            />
          )}
          ListEmptyComponent={
            <EmptyState
              icon="cart-outline"
              title="No purchases yet"
              description="When a seller accepts one of your offers it appears here, with what still has to happen before the animal is yours."
            />
          }
        />
      ) : tab === 'OFFERS_IN' ? (
        <FlatList
          data={toAnswer}
          keyExtractor={(o) => o.id}
          contentContainerStyle={toAnswer.length === 0 ? styles.emptyWrap : styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={inbound.isRefetching}
              onRefresh={() => void inbound.refetch()}
            />
          }
          renderItem={({ item }) => (
            <OfferCard
              offer={item}
              viewerId={profile?.id ?? null}
              busy={busy}
              onAccept={(o) => answerInbound(o, 'ACCEPT')}
              onReject={(o) => answerInbound(o, 'REJECT')}
              onCounter={setCountering}
              onPress={(o) => router.push(`/animal/${o.animalCode}`)}
            />
          )}
          ListEmptyComponent={
            <EmptyState
              icon="mail-open-outline"
              title="Nobody has offered on your stock"
              description="Offer an animal from My stock and processing facilities can bid on it. Their offers arrive here, and you can accept, reject or name a different figure."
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
                  `${item.animalCode} will be transferred to ${item.buyerName ?? 'the buyer'} and will no longer be in your stock.`,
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
              description="When you accept an offer on your stock it becomes a sale, and the steps that finish it appear here."
            />
          }
        />
      )}

      <PayDialog
        visible={paying !== null}
        transactionId={paying?.id ?? null}
        animalCode={paying?.animalCode ?? ''}
        amount={paying?.agreedPrice ?? 0}
        defaultPhone={profile?.phone ?? null}
        onClose={() => setPaying(null)}
      />

      <AmountDialog
        visible={countering !== null}
        title="Counter this offer"
        description={
          countering === null
            ? undefined
            : countering.sellerId === profile?.id
              ? `${countering.buyerName ?? 'A buyer'} offered KSh ${countering.amount.toLocaleString()} for ${countering.animalCode}.`
              : `${countering.sellerName ?? 'The seller'} asked KSh ${countering.amount.toLocaleString()} for ${countering.animalCode}.`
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

/**
 * One purchase, and what is still outstanding on it.
 *
 * The next step is spelled out rather than left implied by a status word. Cash
 * on collection means the app cannot see the money move, so telling each side
 * plainly whose turn it is doing the work a payment integration would
 * otherwise do.
 */
function PurchaseCard({
  sale,
  viewerId,
  busy,
  onPay,
  onConfirmReceipt,
  onPress,
}: {
  sale: TransactionRow;
  viewerId: string | null;
  busy: boolean;
  onPay: () => void;
  onConfirmReceipt: () => void;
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
            from {sale.sellerName ?? 'the seller'}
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

      {step.action === 'PAY' ? (
        <Button
          label="Pay by M-Pesa"
          size="medium"
          icon="phone-portrait-outline"
          onPress={onPay}
          style={styles.step}
        />
      ) : step.action === 'CONFIRM_RECEIPT' ? (
        <Button
          label="Confirm I have received it"
          size="medium"
          icon="checkmark-circle-outline"
          onPress={onConfirmReceipt}
          disabled={busy}
          style={styles.step}
        />
      ) : (
        <View style={styles.step}>
          <Text variant="caption" color={step.actor === 'you' ? 'primary' : 'muted'}>
            {step.actor === 'you' ? 'Your move: ' : 'Waiting for '}
            {step.label}
          </Text>
        </View>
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
    step: { marginTop: theme.spacing.sm },
  });
