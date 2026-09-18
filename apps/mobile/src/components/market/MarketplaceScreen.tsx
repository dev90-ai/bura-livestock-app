/**
 * The marketplace, shared by every role that buys.
 *
 * Traders and processors both buy livestock, and the database has always let
 * both of them — `make_offer` accepts either. Only the trader had a screen, so
 * a processor could be told they could buy direct from a farmer and then find
 * nowhere in the app to do it.
 *
 * One component rather than two copies: the filters a buyer uses are the same
 * whoever they are, and a second copy is how the two drift apart.
 *
 * Unverified animals are shown but marked. A buyer should be able to see what
 * exists and understand why it carries more risk — and an unverified animal
 * cannot in fact be offered on, which the detail screen says plainly.
 */

import { AnimalRow } from '@/components/livestock/AnimalRow';
import { EmptyState } from '@/components/ui/EmptyState';
import { FilterChips, ScreenHeader, SearchBar } from '@/components/ui/ListKit';
import { Text } from '@/components/ui/Text';
import { useMarketplace } from '@/features/livestock/useLivestock';
import { useThemedStyles } from '@/theme/ThemeProvider';
import { VerificationStatus, type Theme } from '@bura/core';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

type Filter = 'ALL' | 'CATTLE' | 'GOAT' | 'SHEEP' | 'CAMEL' | 'VERIFIED' | 'UNDER_50K';

export interface MarketplaceScreenProps {
  /** Shown under the title. Defaults to a plain count. */
  readonly subtitle?: string;
  /** One line above the list, for a role that needs telling what to do here. */
  readonly hint?: string;
}

export function MarketplaceScreen({ subtitle, hint }: MarketplaceScreenProps) {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();

  const { data: listed = [], refetch, isRefetching } = useMarketplace();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('ALL');

  const counts = useMemo(
    () => ({
      ALL: listed.length,
      CATTLE: listed.filter((a) => a.speciesKey === 'CATTLE').length,
      GOAT: listed.filter((a) => a.speciesKey === 'GOAT').length,
      SHEEP: listed.filter((a) => a.speciesKey === 'SHEEP').length,
      CAMEL: listed.filter((a) => a.speciesKey === 'CAMEL').length,
      VERIFIED: listed.filter(
        (a) => a.verificationStatus === VerificationStatus.VERIFIED,
      ).length,
      UNDER_50K: listed.filter((a) => (a.askingPrice ?? 0) < 50_000).length,
    }),
    [listed],
  );

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return listed.filter((a) => {
      if (needle !== '') {
        const hay = [a.code, a.breedName, a.wardName].filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      switch (filter) {
        case 'VERIFIED':
          return a.verificationStatus === VerificationStatus.VERIFIED;
        case 'UNDER_50K':
          return (a.askingPrice ?? 0) < 50_000;
        case 'ALL':
          return true;
        default:
          return a.speciesKey === filter;
      }
    });
  }, [listed, query, filter]);

  const totalValue = useMemo(
    () => visible.reduce((sum, a) => sum + (a.askingPrice ?? 0), 0),
    [visible],
  );

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Marketplace"
        subtitle={subtitle ?? `${listed.length} animals available in Tana River`}
      />

      <View style={styles.controls}>
        <SearchBar
          value={query}
          onChangeText={setQuery}
          placeholder="Search by ID, breed or ward"
        />
        <FilterChips
          selected={filter}
          onSelect={setFilter}
          options={[
            { value: 'ALL', label: 'All', count: counts.ALL },
            { value: 'VERIFIED', label: 'Verified', count: counts.VERIFIED },
            { value: 'CATTLE', label: 'Cattle', count: counts.CATTLE },
            { value: 'GOAT', label: 'Goats', count: counts.GOAT },
            { value: 'SHEEP', label: 'Sheep', count: counts.SHEEP },
            { value: 'CAMEL', label: 'Camels', count: counts.CAMEL },
            { value: 'UNDER_50K', label: 'Under 50k', count: counts.UNDER_50K },
          ]}
        />
      </View>

      {hint !== undefined && (
        <Text variant="caption" color="muted" style={styles.hint}>
          {hint}
        </Text>
      )}

      <FlatList
        data={visible}
        keyExtractor={(a) => a.id}
        renderItem={({ item }) => (
          <AnimalRow
            animal={{ ...item, price: item.askingPrice, saleAgreed: item.saleAgreed }}
            onPress={() => router.push(`/animal/${item.code}`)}
          />
        )}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />
        }
        initialNumToRender={12}
        maxToRenderPerBatch={12}
        windowSize={9}
        contentContainerStyle={visible.length === 0 ? styles.emptyWrap : undefined}
        ListEmptyComponent={
          <EmptyState
            icon="storefront-outline"
            title="Nothing on the market"
            description="No animals are listed for sale right now. Farmers list an animal once a veterinary officer has cleared it, and it appears here straight away."
          />
        }
        ListFooterComponent={
          visible.length > 0 ? (
            <Text variant="caption" color="muted" align="center" style={styles.footer}>
              {visible.length} animals · KSh {totalValue.toLocaleString()} total asking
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
      paddingTop: theme.spacing.sm,
      backgroundColor: theme.colors.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border,
    },
    hint: {
      paddingHorizontal: theme.screenPadding,
      paddingTop: theme.spacing.md,
    },
    emptyWrap: { flexGrow: 1 },
    footer: { paddingVertical: theme.spacing.lg },
  });
