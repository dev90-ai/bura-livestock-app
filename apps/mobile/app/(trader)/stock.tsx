/**
 * Trader — stock on hand.
 *
 * The animals this trader owns, and the one thing they need to do with them:
 * put them back on the market. Without this the trader was a dead end —
 * livestock went in through Purchases and had no way out, which left the
 * processor reachable only direct from a farmer.
 *
 * Re-listing is the same act as a farmer listing for the first time, and it
 * goes through the same function, so the same rules apply: the animal must
 * still be vet-verified, and an animal that has reached a facility or been
 * flagged cannot be listed at all.
 */

import { AmountDialog } from '@/components/trading/AmountDialog';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { FilterChips, ScreenHeader } from '@/components/ui/ListKit';
import { StatusPill } from '@/components/ui/StatusPill';
import { Text } from '@/components/ui/Text';
import { useMyAnimals, useSetListing } from '@/features/livestock/useLivestock';
import { useThemedStyles } from '@/theme/ThemeProvider';
import type { LivestockRow } from '@/api/livestock';
import {
  ANIMAL_STATUS_PRESENTATION,
  AnimalStatus,
  VerificationStatus,
  type AnimalStatus as AnimalStatusType,
  type Theme,
} from '@bura/core';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, FlatList, RefreshControl, StyleSheet, View } from 'react-native';

type Filter = 'HOLDING' | 'LISTED' | 'GONE';

/** States an owner can still put on the market. */
function canList(animal: LivestockRow): boolean {
  return (
    animal.verificationStatus === VerificationStatus.VERIFIED &&
    (animal.status === AnimalStatus.SOLD ||
      animal.status === AnimalStatus.VERIFIED ||
      animal.status === AnimalStatus.REGISTERED)
  );
}

export default function TraderStock() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();

  const herd = useMyAnimals();
  const listing = useSetListing();

  const [filter, setFilter] = useState<Filter>('HOLDING');
  const [pricing, setPricing] = useState<LivestockRow | null>(null);

  const rows = herd.data ?? [];

  const groups = useMemo(() => {
    const listed = rows.filter(
      (a) =>
        a.status === AnimalStatus.AVAILABLE_FOR_SALE ||
        a.status === AnimalStatus.OFFER_PENDING,
    );
    // Gone from the trader's hands: at a facility or out of the food chain.
    const gone = rows.filter(
      (a) =>
        a.status === AnimalStatus.RECEIVED ||
        a.status === AnimalStatus.SLAUGHTERED ||
        a.status === AnimalStatus.PROCESSED ||
        a.status === AnimalStatus.FLAGGED ||
        a.status === AnimalStatus.DECEASED ||
        a.status === AnimalStatus.STOLEN,
    );
    const busy = new Set([...listed, ...gone].map((a) => a.id));
    return { holding: rows.filter((a) => !busy.has(a.id)), listed, gone };
  }, [rows]);

  const visible =
    filter === 'HOLDING' ? groups.holding : filter === 'LISTED' ? groups.listed : groups.gone;

  const fail = (error: unknown) =>
    Alert.alert('Could not do that', error instanceof Error ? error.message : String(error));

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="My stock"
        subtitle={
          groups.holding.length === 0
            ? 'Nothing waiting to be sold on'
            : `${groups.holding.length} ready to sell on`
        }
      />

      <View style={styles.controls}>
        <FilterChips
          selected={filter}
          onSelect={setFilter}
          options={[
            { value: 'HOLDING', label: 'Holding', count: groups.holding.length },
            { value: 'LISTED', label: 'On the market', count: groups.listed.length },
            { value: 'GONE', label: 'Moved on', count: groups.gone.length },
          ]}
        />
      </View>

      <FlatList
        data={visible}
        keyExtractor={(a) => a.id}
        contentContainerStyle={visible.length === 0 ? styles.emptyWrap : styles.listContent}
        refreshControl={
          <RefreshControl refreshing={herd.isRefetching} onRefresh={() => void herd.refetch()} />
        }
        renderItem={({ item }) => {
          const listed =
            item.status === AnimalStatus.AVAILABLE_FOR_SALE ||
            item.status === AnimalStatus.OFFER_PENDING;

          return (
            <Card style={styles.card} onPress={() => router.push(`/animal/${item.code}`)}>
              <View style={styles.header}>
                <View style={styles.headerText}>
                  <Text variant="bodyLarge">{item.code}</Text>
                  <Text variant="caption" color="muted">
                    {item.breedName ?? item.speciesKey.toLowerCase()}
                    {item.weightKg === null ? '' : ` · ${item.weightKg} kg`}
                    {item.wardName === null ? '' : ` · ${item.wardName}`}
                  </Text>
                </View>
                <StatusPill
                  presentation={ANIMAL_STATUS_PRESENTATION[item.status as AnimalStatusType]}
                  size="small"
                />
              </View>

              {item.askingPrice !== null && (
                <Text variant="h3" style={styles.price}>
                  KSh {item.askingPrice.toLocaleString()}
                </Text>
              )}

              {listed ? (
                <Button
                  label={
                    item.status === AnimalStatus.OFFER_PENDING
                      ? 'Offers pending — see them'
                      : 'Take off the market'
                  }
                  size="medium"
                  variant="secondary"
                  icon={item.status === AnimalStatus.OFFER_PENDING ? 'chatbubbles' : 'remove-circle'}
                  disabled={listing.isPending}
                  onPress={() => {
                    if (item.status === AnimalStatus.OFFER_PENDING) {
                      router.push(`/animal/${item.code}`);
                      return;
                    }
                    listing.mutate(
                      { animalId: item.id, list: false, askingPrice: null },
                      { onError: fail },
                    );
                  }}
                  style={styles.action}
                />
              ) : canList(item) ? (
                <Button
                  label="List for sale"
                  size="medium"
                  icon="pricetag"
                  disabled={listing.isPending}
                  onPress={() => setPricing(item)}
                  style={styles.action}
                />
              ) : (
                <Text variant="caption" color="muted" style={styles.action}>
                  {item.verificationStatus === VerificationStatus.VERIFIED
                    ? 'This animal has moved on and cannot be listed again.'
                    : 'A veterinary officer has not cleared this animal.'}
                </Text>
              )}
            </Card>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            icon="cube-outline"
            title={
              filter === 'HOLDING'
                ? 'No stock on hand'
                : filter === 'LISTED'
                  ? 'Nothing listed'
                  : 'Nothing has moved on yet'
            }
            description={
              filter === 'HOLDING'
                ? 'Animals you buy appear here once the seller hands them over. From here you can put them back on the market for a processor or another trader.'
                : filter === 'LISTED'
                  ? 'List an animal from the Holding tab and it will show here while buyers make offers.'
                  : 'Animals you sell on, or that go to a processing facility, are listed here.'
            }
            actionLabel={filter === 'HOLDING' ? 'Browse the marketplace' : undefined}
            onAction={filter === 'HOLDING' ? () => router.push('/(trader)/market') : undefined}
          />
        }
      />

      <AmountDialog
        visible={pricing !== null}
        title="Set your asking price"
        description={
          pricing === null
            ? undefined
            : `What are you asking for ${pricing.code}? Buyers will see this on the marketplace and can offer against it.`
        }
        confirmLabel="List for sale"
        initialAmount={pricing?.askingPrice ?? null}
        busy={listing.isPending}
        onCancel={() => setPricing(null)}
        onConfirm={(amount) => {
          if (pricing === null) return;
          listing.mutate(
            { animalId: pricing.id, list: true, askingPrice: amount },
            {
              onSuccess: () => setPricing(null),
              onError: (error) => {
                setPricing(null);
                fail(error);
              },
            },
          );
        }}
      />
    </View>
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
    price: { marginTop: theme.spacing.sm },
    action: { marginTop: theme.spacing.md },
  });
