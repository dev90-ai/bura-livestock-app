/**
 * The farmer's herd.
 *
 * Search, status filters, and a dense scrollable list. Counts on the filter
 * chips come from the same rows the list renders, so a chip can never promise
 * animals the list does not show.
 */

import { animalsOf } from '@/api/mock/db';
import { useDemoOwnerId } from '@/api/mock/identity';
import { AnimalRow } from '@/components/livestock/AnimalRow';
import { EmptyState } from '@/components/ui/EmptyState';
import { FilterChips, ScreenHeader, SearchBar } from '@/components/ui/ListKit';
import { Text } from '@/components/ui/Text';
import { useProfile } from '@/stores/session';
import { useThemedStyles } from '@/theme/ThemeProvider';
import { AnimalStatus, VerificationStatus, type Theme, type Uuid } from '@bura/core';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

type Filter = 'ALL' | 'VERIFIED' | 'PENDING' | 'FOR_SALE' | 'SOLD';

export default function FarmerLivestock() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const profile = useProfile();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('ALL');

  const ownerId = useDemoOwnerId();

  const herd = useMemo(() => animalsOf(ownerId), [ownerId]);

  const counts = useMemo(
    () => ({
      ALL: herd.length,
      VERIFIED: herd.filter((a) => a.verificationStatus === VerificationStatus.VERIFIED).length,
      PENDING: herd.filter((a) => a.verificationStatus !== VerificationStatus.VERIFIED).length,
      FOR_SALE: herd.filter((a) => a.status === AnimalStatus.AVAILABLE_FOR_SALE).length,
      SOLD: herd.filter((a) => a.status === AnimalStatus.SOLD).length,
    }),
    [herd],
  );

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();

    return herd.filter((animal) => {
      // Search covers code, breed and ward — the three things a farmer
      // actually remembers about an animal.
      if (needle !== '') {
        const haystack = [animal.code, animal.breedName, animal.wardName]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(needle)) return false;
      }

      switch (filter) {
        case 'VERIFIED':
          return animal.verificationStatus === VerificationStatus.VERIFIED;
        case 'PENDING':
          return animal.verificationStatus !== VerificationStatus.VERIFIED;
        case 'FOR_SALE':
          return animal.status === AnimalStatus.AVAILABLE_FOR_SALE;
        case 'SOLD':
          return animal.status === AnimalStatus.SOLD;
        case 'ALL':
          return true;
      }
    });
  }, [herd, query, filter]);

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="My livestock"
        subtitle={`${herd.length} animals registered`}
        actionIcon="add"
        actionLabel="Register animal"
        onAction={() => router.push('/register')}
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
            { value: 'PENDING', label: 'Unverified', count: counts.PENDING },
            { value: 'FOR_SALE', label: 'For sale', count: counts.FOR_SALE },
            { value: 'SOLD', label: 'Sold', count: counts.SOLD },
          ]}
        />
      </View>

      <FlatList
        data={visible}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <AnimalRow
            animal={item}
            onPress={() => router.push(`/animal/${item.code}`)}
          />
        )}
        // Windowing matters here: a large herd on a low-end phone is exactly
        // where a naive list drops frames.
        initialNumToRender={12}
        maxToRenderPerBatch={12}
        windowSize={9}
        contentContainerStyle={visible.length === 0 ? styles.emptyWrap : undefined}
        ListEmptyComponent={
          <EmptyState
            icon={query === '' ? 'albums-outline' : 'search-outline'}
            title={query === '' ? 'No animals here yet' : 'No matches'}
            description={
              query === ''
                ? 'Register your first animal to give it a QR ear tag and a permanent record.'
                : 'Try a different ID, breed or ward.'
            }
            {...(query === ''
              ? {
                  actionLabel: 'Register animal',
                  onAction: () => router.push('/register'),
                }
              : {})}
          />
        }
        ListFooterComponent={
          visible.length > 0 ? (
            <Text variant="caption" color="muted" align="center" style={styles.footer}>
              {visible.length} of {herd.length} animals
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
