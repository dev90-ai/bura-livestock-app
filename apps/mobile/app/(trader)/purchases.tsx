/**
 * Trader — offers and purchases.
 *
 * Tabbed by stage, which is how a trader thinks about their book: what am I
 * waiting on, what have I won, what have I collected.
 */

import { OFFERS, SALES } from '@/api/mock/records';
import { EmptyState } from '@/components/ui/EmptyState';
import { FilterChips, ScreenHeader } from '@/components/ui/ListKit';
import { RecordRow } from '@/components/ui/RecordRow';
import { StatusPill } from '@/components/ui/StatusPill';
import { Text } from '@/components/ui/Text';
import { useThemedStyles } from '@/theme/ThemeProvider';
import {
  OFFER_STATUS_PRESENTATION,
  OfferStatus,
  TRANSACTION_STATUS_PRESENTATION,
  TransactionStatus,
  type Theme,
} from '@bura/core';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

type Tab = 'OFFERS' | 'ACCEPTED' | 'PURCHASED' | 'CANCELLED';

export default function TraderPurchases() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('OFFERS');

  const accepted = useMemo(
    () => SALES.filter((s) => s.status !== TransactionStatus.COMPLETED),
    [],
  );
  const purchased = useMemo(
    () => SALES.filter((s) => s.status === TransactionStatus.COMPLETED),
    [],
  );

  const counts = {
    OFFERS: OFFERS.length,
    ACCEPTED: accepted.length,
    PURCHASED: purchased.length,
    CANCELLED: 0,
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Purchases"
        subtitle={`${OFFERS.length} open offers · ${purchased.length} animals bought`}
      />

      <View style={styles.controls}>
        <FilterChips
          selected={tab}
          onSelect={setTab}
          options={[
            { value: 'OFFERS', label: 'Offers', count: counts.OFFERS },
            { value: 'ACCEPTED', label: 'Accepted', count: counts.ACCEPTED },
            { value: 'PURCHASED', label: 'Purchased', count: counts.PURCHASED },
            { value: 'CANCELLED', label: 'Cancelled', count: counts.CANCELLED },
          ]}
        />
      </View>

      {tab === 'OFFERS' && (
        <FlatList
          data={OFFERS}
          keyExtractor={(o) => o.id}
          renderItem={({ item }) => (
            <RecordRow
              title={item.animal.code}
              subtitle={`${item.animal.breedName ?? ''} · ${item.sellerName}`}
              meta={`Asking KSh ${item.askingPrice.toLocaleString()} · ${item.whenLabel}`}
              icon="chatbubble-ellipses"
              tone={item.status === OfferStatus.COUNTERED ? 'info' : 'warning'}
              value={`KSh ${item.amount.toLocaleString()}`}
              valueCaption="your offer"
              badge={
                <StatusPill
                  presentation={OFFER_STATUS_PRESENTATION[item.status]}
                  size="small"
                />
              }
              onPress={() => router.push(`/animal/${item.animal.code}`)}
            />
          )}
          contentContainerStyle={OFFERS.length === 0 ? styles.emptyWrap : undefined}
          ListEmptyComponent={
            <EmptyState
              icon="chatbubble-ellipses-outline"
              title="No open offers"
              description="Browse the market and make an offer on an animal you want."
              actionLabel="Browse market"
              onAction={() => router.push('/(trader)/market')}
            />
          }
        />
      )}

      {tab === 'ACCEPTED' && (
        <FlatList
          data={accepted}
          keyExtractor={(s) => s.id}
          renderItem={({ item }) => (
            <RecordRow
              title={item.animal.code}
              subtitle={`${item.animal.breedName ?? ''} · ${item.counterpartyName}`}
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
          contentContainerStyle={accepted.length === 0 ? styles.emptyWrap : undefined}
          ListEmptyComponent={
            <EmptyState
              icon="checkmark-circle-outline"
              title="Nothing awaiting collection"
              description="Accepted offers appear here until the animal reaches you."
            />
          }
        />
      )}

      {tab === 'PURCHASED' && (
        <FlatList
          data={purchased}
          keyExtractor={(s) => s.id}
          renderItem={({ item }) => (
            <RecordRow
              title={item.animal.code}
              subtitle={`${item.animal.breedName ?? ''} · from ${item.counterpartyName}`}
              meta={item.whenLabel}
              icon="bag-handle"
              tone="success"
              value={`KSh ${item.amount.toLocaleString()}`}
              onPress={() => router.push(`/animal/${item.animal.code}`)}
            />
          )}
          ListFooterComponent={
            purchased.length > 0 ? (
              <Text variant="caption" color="muted" align="center" style={styles.footer}>
                KSh{' '}
                {purchased.reduce((sum, s) => sum + s.amount, 0).toLocaleString()} spent in
                total
              </Text>
            ) : null
          }
          contentContainerStyle={purchased.length === 0 ? styles.emptyWrap : undefined}
          ListEmptyComponent={
            <EmptyState
              icon="bag-handle-outline"
              title="No purchases yet"
              description="Animals you have bought and collected appear here."
            />
          }
        />
      )}

      {tab === 'CANCELLED' && (
        <EmptyState
          icon="close-circle-outline"
          title="Nothing cancelled"
          description="Withdrawn, rejected and expired offers appear here so you can see what did not go through."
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
