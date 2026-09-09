/**
 * Veterinary officer — animals in their wards.
 *
 * The clinical view of the herd: what is cleared, what is waiting, and what
 * needs following up. Health alerts lead, because those are the animals that
 * can start an outbreak.
 */

import { ALL_ANIMALS } from '@/api/mock/db';
import { AnimalRow } from '@/components/livestock/AnimalRow';
import { EmptyState } from '@/components/ui/EmptyState';
import { FilterChips, ScreenHeader, SearchBar } from '@/components/ui/ListKit';
import { Text } from '@/components/ui/Text';
import { useThemedStyles } from '@/theme/ThemeProvider';
import { AnimalStatus, VerificationStatus, type Theme } from '@bura/core';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

type Filter = 'ALERTS' | 'PENDING' | 'VERIFIED' | 'ALL';

export default function VetAnimals() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('ALL');

  const counts = useMemo(
    () => ({
      ALL: ALL_ANIMALS.length,
      ALERTS: ALL_ANIMALS.filter(
        (a) => a.status === AnimalStatus.FLAGGED || a.status === AnimalStatus.STOLEN,
      ).length,
      PENDING: ALL_ANIMALS.filter(
        (a) => a.verificationStatus === VerificationStatus.PENDING,
      ).length,
      VERIFIED: ALL_ANIMALS.filter(
        (a) => a.verificationStatus === VerificationStatus.VERIFIED,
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
        case 'ALERTS':
          return a.status === AnimalStatus.FLAGGED || a.status === AnimalStatus.STOLEN;
        case 'PENDING':
          return a.verificationStatus === VerificationStatus.PENDING;
        case 'VERIFIED':
          return a.verificationStatus === VerificationStatus.VERIFIED;
        case 'ALL':
          return true;
      }
    });
  }, [query, filter]);

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Animals"
        subtitle={`${counts.ALERTS} health alerts · ${counts.PENDING} awaiting check`}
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
            { value: 'ALERTS', label: 'Health alerts', count: counts.ALERTS },
            { value: 'PENDING', label: 'Awaiting check', count: counts.PENDING },
            { value: 'VERIFIED', label: 'Cleared', count: counts.VERIFIED },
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
            icon={filter === 'ALERTS' ? 'shield-checkmark-outline' : 'search-outline'}
            title={filter === 'ALERTS' ? 'No health alerts' : 'Nothing matches'}
            description={
              filter === 'ALERTS'
                ? 'No animals in your wards are currently flagged.'
                : 'Try a different ID, breed, ward or filter.'
            }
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
