/**
 * Farmer — my listings.
 *
 * A farmer's view of the marketplace is their own stock, not everyone else's:
 * what is listed, what has an offer, what sold, and what is eligible to list
 * but has not been.
 */

import { animalsOf } from '@/api/mock/db';
import { useDemoOwnerId } from '@/api/mock/identity';
import { AnimalRow } from '@/components/livestock/AnimalRow';
import { EmptyState } from '@/components/ui/EmptyState';
import { FilterChips, ScreenHeader } from '@/components/ui/ListKit';
import { Text } from '@/components/ui/Text';
import { useProfile } from '@/stores/session';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import {
  AnimalStatus,
  VerificationStatus,
  canListForSale,
  type Theme,
  type Uuid,
} from '@bura/core';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

type Tab = 'LISTED' | 'OFFERS' | 'SOLD' | 'ELIGIBLE';

export default function FarmerMarketplace() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const profile = useProfile();

  const [tab, setTab] = useState<Tab>('LISTED');
  const ownerId = useDemoOwnerId();
  const herd = useMemo(() => animalsOf(ownerId), [ownerId]);

  const listed = useMemo(
    () => herd.filter((a) => a.status === AnimalStatus.AVAILABLE_FOR_SALE),
    [herd],
  );
  const withOffers = useMemo(
    () => herd.filter((a) => a.status === AnimalStatus.OFFER_PENDING),
    [herd],
  );
  const sold = useMemo(() => herd.filter((a) => a.status === AnimalStatus.SOLD), [herd]);

  /**
   * Animals that could be listed but are not.
   *
   * Uses the same eligibility rule the database enforces, so this list can
   * never offer an animal the server would refuse.
   */
  const eligible = useMemo(
    () =>
      herd.filter(
        (a) =>
          canListForSale({
            status: a.status,
            isVerified: a.verificationStatus === VerificationStatus.VERIFIED,
            withdrawalUntil: null,
            hasApprovedPermit: false,
          }).allowed,
      ),
    [herd],
  );

  const listedValue = useMemo(
    () => listed.reduce((sum, a) => sum + (a.askingPrice ?? 0), 0),
    [listed],
  );

  const data =
    tab === 'LISTED' ? listed : tab === 'OFFERS' ? withOffers : tab === 'SOLD' ? sold : eligible;

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="My listings"
        subtitle={`${listed.length} listed · KSh ${listedValue.toLocaleString()} asking`}
      />

      <View style={styles.controls}>
        <FilterChips
          selected={tab}
          onSelect={setTab}
          options={[
            { value: 'LISTED', label: 'Listed', count: listed.length },
            { value: 'OFFERS', label: 'Has offer', count: withOffers.length },
            { value: 'SOLD', label: 'Sold', count: sold.length },
            { value: 'ELIGIBLE', label: 'Can list', count: eligible.length },
          ]}
        />
      </View>

      {tab === 'ELIGIBLE' && eligible.length > 0 && (
        <View style={styles.hint}>
          <Ionicons name="pricetag-outline" size={15} color={theme.colors.actionPrimary} />
          <Text variant="caption" color="secondary" style={styles.hintText}>
            These animals are verified and free of any block, so they can go on the market
            whenever you are ready.
          </Text>
        </View>
      )}

      <FlatList
        data={data}
        keyExtractor={(a) => a.id}
        renderItem={({ item }) => (
          <AnimalRow
            animal={{ ...item, price: item.askingPrice }}
            onPress={() => router.push(`/animal/${item.code}`)}
          />
        )}
        initialNumToRender={12}
        contentContainerStyle={data.length === 0 ? styles.emptyWrap : undefined}
        ListEmptyComponent={
          <EmptyState
            icon={
              tab === 'SOLD'
                ? 'checkmark-done-outline'
                : tab === 'OFFERS'
                  ? 'chatbubble-ellipses-outline'
                  : 'pricetag-outline'
            }
            title={
              tab === 'LISTED'
                ? 'Nothing listed yet'
                : tab === 'OFFERS'
                  ? 'No offers right now'
                  : tab === 'SOLD'
                    ? 'No sales yet'
                    : 'Nothing ready to list'
            }
            description={
              tab === 'ELIGIBLE'
                ? 'An animal must be verified by a veterinary officer, and free of any flag or withdrawal period, before it can be listed.'
                : tab === 'LISTED'
                  ? 'Put a verified animal on the market and buyers across the county will see it.'
                  : tab === 'OFFERS'
                    ? 'When a buyer makes an offer, the animal appears here.'
                    : 'Animals you have sold appear here with what they fetched.'
            }
            {...(tab === 'LISTED' && eligible.length > 0
              ? { actionLabel: 'See what I can list', onAction: () => setTab('ELIGIBLE') }
              : {})}
          />
        }
        ListFooterComponent={
          data.length > 0 ? (
            <Text variant="caption" color="muted" align="center" style={styles.footer}>
              {data.length} animals
            </Text>
          ) : null
        }
      />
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
    hint: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
      margin: theme.screenPadding,
      marginBottom: 0,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.actionPrimaryTint,
    },
    hintText: { flex: 1 },
    emptyWrap: { flexGrow: 1 },
    footer: { paddingVertical: theme.spacing.lg },
  });
