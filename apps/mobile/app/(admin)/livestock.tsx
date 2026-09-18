/**
 * Administrator — the county livestock registry.
 *
 * Every animal across every owner and ward, which is the view no individual
 * farmer or trader gets. Flagged animals are filterable because they are the
 * ones needing action.
 */

import { useCountyAnimals } from '@/features/livestock/useLivestock';
import { AnimalRow } from '@/components/livestock/AnimalRow';
import { EmptyState } from '@/components/ui/EmptyState';
import { FilterChips, ScreenHeader, SearchBar } from '@/components/ui/ListKit';
import { Text } from '@/components/ui/Text';
import { useThemedStyles } from '@/theme/ThemeProvider';
import { AnimalStatus, VerificationStatus, type Theme } from '@bura/core';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

type Filter = 'ALL' | 'VERIFIED' | 'PENDING' | 'FOR_SALE' | 'PROCESSED' | 'FLAGGED';

export default function AdminLivestock() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();

  const { data: ALL_ANIMALS = [] } = useCountyAnimals();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('ALL');

  const counts = useMemo(
    () => ({
      ALL: ALL_ANIMALS.length,
      VERIFIED: ALL_ANIMALS.filter((a) => a.verificationStatus === VerificationStatus.VERIFIED)
        .length,
      PENDING: ALL_ANIMALS.filter((a) => a.verificationStatus !== VerificationStatus.VERIFIED)
        .length,
      FOR_SALE: ALL_ANIMALS.filter((a) => a.status === AnimalStatus.AVAILABLE_FOR_SALE).length,
      PROCESSED: ALL_ANIMALS.filter((a) => a.status === AnimalStatus.PROCESSED).length,
      FLAGGED: ALL_ANIMALS.filter(
        (a) => a.status === AnimalStatus.FLAGGED || a.status === AnimalStatus.STOLEN,
      ).length,
    }),
    [],
  );

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return ALL_ANIMALS.filter((a) => {
      if (needle !== '') {
        const hay = [a.code, a.breedName, a.wardName].filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      switch (filter) {
        case 'VERIFIED':
          return a.verificationStatus === VerificationStatus.VERIFIED;
        case 'PENDING':
          return a.verificationStatus !== VerificationStatus.VERIFIED;
        case 'FOR_SALE':
          return a.status === AnimalStatus.AVAILABLE_FOR_SALE;
        case 'PROCESSED':
          return a.status === AnimalStatus.PROCESSED;
        case 'FLAGGED':
          return a.status === AnimalStatus.FLAGGED || a.status === AnimalStatus.STOLEN;
        case 'ALL':
          return true;
      }
    });
  }, [query, filter]);

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Livestock registry"
        subtitle={`${ALL_ANIMALS.length} animals across the county`}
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
            { value: 'FLAGGED', label: 'Flagged', count: counts.FLAGGED },
            { value: 'PENDING', label: 'Unverified', count: counts.PENDING },
            { value: 'VERIFIED', label: 'Verified', count: counts.VERIFIED },
            { value: 'FOR_SALE', label: 'For sale', count: counts.FOR_SALE },
            { value: 'PROCESSED', label: 'Processed', count: counts.PROCESSED },
          ]}
        />
      </View>

      <FlatList
        data={visible}
        keyExtractor={(a) => a.id}
        renderItem={({ item }) => (
          <AnimalRow animal={item} onPress={() => router.push(`/animal/${item.code}`)} />
        )}
        initialNumToRender={12}
        maxToRenderPerBatch={12}
        windowSize={9}
        contentContainerStyle={visible.length === 0 ? styles.emptyWrap : undefined}
        ListEmptyComponent={
          <EmptyState
            icon="search-outline"
            title="No animals match"
            description="Try a different ID, breed, ward or filter."
          />
        }
        ListFooterComponent={
          visible.length > 0 ? (
            <Text variant="caption" color="muted" align="center" style={styles.footer}>
              {visible.length} of {ALL_ANIMALS.length} animals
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
    emptyWrap: { flexGrow: 1 },
    footer: { paddingVertical: theme.spacing.lg },
  });
