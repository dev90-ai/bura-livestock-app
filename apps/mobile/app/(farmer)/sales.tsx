/**
 * Farmer — offers and sales.
 *
 * Offers first: an unanswered offer is money waiting on a decision, and it is
 * the single most time-sensitive thing in a farmer's day here.
 */

import { useDemoOwnerId } from '@/api/mock/identity';
import { offersFor, salesOf } from '@/api/mock/records';
import { EmptyState } from '@/components/ui/EmptyState';
import { FilterChips, ScreenHeader } from '@/components/ui/ListKit';
import { RecordRow } from '@/components/ui/RecordRow';
import { StatusPill } from '@/components/ui/StatusPill';
import { Text } from '@/components/ui/Text';
import { useProfile } from '@/stores/session';
import { useThemedStyles } from '@/theme/ThemeProvider';
import {
  OFFER_STATUS_PRESENTATION,
  TRANSACTION_STATUS_PRESENTATION,
  TransactionStatus,
  type Theme,
  type Uuid,
} from '@bura/core';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

type Tab = 'OFFERS' | 'IN_PROGRESS' | 'COMPLETED';

export default function FarmerSales() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const profile = useProfile();

  const [tab, setTab] = useState<Tab>('OFFERS');
  const ownerId = useDemoOwnerId();

  const offers = useMemo(() => offersFor(ownerId), [ownerId]);
  const sales = useMemo(() => salesOf(ownerId), [ownerId]);

  const inProgress = useMemo(
    () => sales.filter((s) => s.status !== TransactionStatus.COMPLETED),
    [sales],
  );
  const completed = useMemo(
    () => sales.filter((s) => s.status === TransactionStatus.COMPLETED),
    [sales],
  );

  const earned = useMemo(
    () => completed.reduce((sum, s) => sum + s.amount, 0),
    [completed],
  );

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Sales"
        subtitle={`${offers.length} offers waiting · KSh ${earned.toLocaleString()} earned`}
      />

      <View style={styles.controls}>
        <FilterChips
          selected={tab}
          onSelect={setTab}
          options={[
            { value: 'OFFERS', label: 'Offers', count: offers.length },
            { value: 'IN_PROGRESS', label: 'In progress', count: inProgress.length },
            { value: 'COMPLETED', label: 'Completed', count: completed.length },
          ]}
        />
      </View>

      {tab === 'OFFERS' && (
        <FlatList
          data={offers}
          keyExtractor={(o) => o.id}
          renderItem={({ item }) => (
            <RecordRow
              title={item.animal.code}
              subtitle={`${item.animal.breedName ?? ''} · from ${item.buyerName}`}
              meta={`You asked KSh ${item.askingPrice.toLocaleString()} · ${item.whenLabel}`}
              icon="chatbubble-ellipses"
              tone="warning"
              value={`KSh ${item.amount.toLocaleString()}`}
              valueCaption="offered"
              badge={
                <StatusPill
                  presentation={OFFER_STATUS_PRESENTATION[item.status]}
                  size="small"
                />
              }
              onPress={() => router.push(`/animal/${item.animal.code}`)}
            />
          )}
          contentContainerStyle={offers.length === 0 ? styles.emptyWrap : undefined}
          ListEmptyComponent={
            <EmptyState
              icon="chatbubble-ellipses-outline"
              title="No offers yet"
              description="When a buyer makes an offer on one of your listed animals, it appears here for you to accept, counter or reject."
              actionLabel="See my listings"
              onAction={() => router.push('/(farmer)/marketplace')}
            />
          }
        />
      )}

      {tab === 'IN_PROGRESS' && (
        <FlatList
          data={inProgress}
          keyExtractor={(s) => s.id}
          renderItem={({ item }) => (
            <RecordRow
              title={item.animal.code}
              subtitle={`${item.animal.breedName ?? ''} · to ${item.counterpartyName}`}
              meta={item.whenLabel}
              icon={item.status === TransactionStatus.IN_TRANSIT ? 'navigate' : 'business'}
              tone={item.status === TransactionStatus.IN_TRANSIT ? 'info' : 'earth'}
              value={`KSh ${item.amount.toLocaleString()}`}
              badge={
                <StatusPill
                  presentation={TRANSACTION_STATUS_PRESENTATION[item.status]}
                  size="small"
                />
              }
              onPress={() => router.push(`/animal/${item.animal.code}`)}
            />
          )}
          contentContainerStyle={inProgress.length === 0 ? styles.emptyWrap : undefined}
          ListEmptyComponent={
            <EmptyState
              icon="hourglass-outline"
              title="Nothing in progress"
              description="Sales awaiting payment, collection or delivery appear here."
            />
          }
        />
      )}

      {tab === 'COMPLETED' && (
        <FlatList
          data={completed}
          keyExtractor={(s) => s.id}
          renderItem={({ item }) => (
            <RecordRow
              title={item.animal.code}
              subtitle={`${item.animal.breedName ?? ''} · to ${item.counterpartyName}`}
              meta={item.whenLabel}
              icon="cash"
              tone="success"
              value={`KSh ${item.amount.toLocaleString()}`}
              onPress={() => router.push(`/animal/${item.animal.code}`)}
            />
          )}
          ListFooterComponent={
            completed.length > 0 ? (
              <Text variant="caption" color="muted" align="center" style={styles.footer}>
                KSh {earned.toLocaleString()} across {completed.length} sales
              </Text>
            ) : null
          }
          contentContainerStyle={completed.length === 0 ? styles.emptyWrap : undefined}
          ListEmptyComponent={
            <EmptyState
              icon="cash-outline"
              title="No completed sales"
              description="Once a sale finishes and payment clears, it appears here with a downloadable receipt."
            />
          }
        />
      )}
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.colors.background },
    controls: {
      paddingHorizontal: theme.screenPadding,
      backgroundColor: theme.colors.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border,
    },
    emptyWrap: { flexGrow: 1 },
    footer: { paddingVertical: theme.spacing.lg },
  });
