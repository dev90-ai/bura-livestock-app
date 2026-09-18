/**
 * Administrator — users.
 *
 * Every account in the county, filterable by role, with the verification queue
 * surfaced first because it is the thing blocking people from trading.
 *
 * Tapping a user opens their record, where the account actions live. Note what
 * is absent: there is no delete. Deleting a farmer who has sold animals would
 * break the traceability chain those sales belong to, so the only options are
 * suspend and deactivate.
 */

import { useCountyUsers, type CountyUser } from '@/features/users/useUsers';
import { EmptyState } from '@/components/ui/EmptyState';
import { FilterChips, ScreenHeader, SearchBar } from '@/components/ui/ListKit';
import { RecordRow } from '@/components/ui/RecordRow';
import { StatusPill } from '@/components/ui/StatusPill';
import { Text } from '@/components/ui/Text';
import { useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import {
  AccountStatus,
  UserRole,
  VERIFICATION_STATUS_PRESENTATION,
  VerificationStatus,
  roleSpec,
  type Theme,
} from '@bura/core';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet, View } from 'react-native';

type Filter = 'ALL' | UserRole | 'SUSPENDED';

export default function AdminUsers() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const { t } = useTranslation();

  const { data: USERS = [] } = useCountyUsers();
  const VERIFICATION_QUEUE = USERS.filter(
    (u) => u.verification === VerificationStatus.PENDING,
  );

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('ALL');

  const counts = useMemo(
    () => ({
      ALL: USERS.length,
      FARMER: USERS.filter((u) => u.role === UserRole.FARMER).length,
      TRADER: USERS.filter((u) => u.role === UserRole.TRADER).length,
      VET_OFFICER: USERS.filter((u) => u.role === UserRole.VET_OFFICER).length,
      PROCESSOR: USERS.filter((u) => u.role === UserRole.PROCESSOR).length,
      SUSPENDED: USERS.filter((u) => u.status !== AccountStatus.ACTIVE).length,
    }),
    [],
  );

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return USERS.filter((u) => {
      if (needle !== '') {
        const hay = [u.name, u.email, u.phone, u.ward].filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      if (filter === 'ALL') return true;
      if (filter === 'SUSPENDED') return u.status !== AccountStatus.ACTIVE;
      return u.role === filter;
    });
  }, [query, filter]);

  return (
    <View style={styles.root}>
      <ScreenHeader title="Users" subtitle={`${USERS.length} accounts in Tana River`} />

      <View style={styles.controls}>
        <SearchBar
          value={query}
          onChangeText={setQuery}
          placeholder="Search by name, business or phone"
        />
        <FilterChips
          selected={filter}
          onSelect={setFilter}
          options={[
            { value: 'ALL', label: 'All', count: counts.ALL },
            { value: UserRole.FARMER, label: 'Farmers', count: counts.FARMER },
            { value: UserRole.TRADER, label: 'Traders', count: counts.TRADER },
            { value: UserRole.VET_OFFICER, label: 'Officers', count: counts.VET_OFFICER },
            { value: UserRole.PROCESSOR, label: 'Processors', count: counts.PROCESSOR },
            { value: 'SUSPENDED', label: 'Suspended', count: counts.SUSPENDED },
          ]}
        />
      </View>

      <FlatList
        data={visible}
        keyExtractor={(u) => u.id}
        ListHeaderComponent={
          filter === 'ALL' && query === '' && VERIFICATION_QUEUE.length > 0 ? (
            <View style={styles.queue}>
              <View style={styles.queueHead}>
                <Ionicons name="shield-half-outline" size={15} color="#A87C00" />
                <Text variant="captionMedium" color="warning">
                  {VERIFICATION_QUEUE.length} awaiting verification
                </Text>
              </View>
              <Text variant="caption" color="secondary">
                These accounts can browse but cannot trade until their documents are approved.
              </Text>
            </View>
          ) : null
        }
        renderItem={({ item }) => <UserListRow user={item} onPress={() => router.push(`/user/${item.id}`)} />}
        contentContainerStyle={visible.length === 0 ? styles.emptyWrap : undefined}
        ListEmptyComponent={
          <EmptyState
            icon="people-outline"
            title="No accounts match"
            description="Try a different name, role or search term."
          />
        }
        ListFooterComponent={
          visible.length > 0 ? (
            <Text variant="caption" color="muted" align="center" style={styles.footer}>
              {visible.length} of {USERS.length} accounts
            </Text>
          ) : null
        }
      />
    </View>
  );

  function UserListRow({ user, onPress }: { user: CountyUser; onPress: () => void }) {
    const spec = roleSpec(user.role);
    const initials = user.name
      .split(' ')
      .slice(0, 2)
      .map((p) => p[0] ?? '')
      .join('')
      .toUpperCase();

    return (
      <RecordRow
        title={user.name}
        subtitle={`${t(spec.titleKey)}${user.ward === null ? '' : ` · ${user.ward}`}`}
        meta={user.email ?? user.phone}
        initials={initials}
        tone={
          user.status !== AccountStatus.ACTIVE
            ? 'danger'
            : user.verification === VerificationStatus.PENDING
              ? 'warning'
              : 'primary'
        }
        badge={
          <StatusPill
            presentation={VERIFICATION_STATUS_PRESENTATION[user.verification]}
            size="small"
          />
        }
        onPress={onPress}
      />
    );
  }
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
    queue: {
      margin: theme.screenPadding,
      marginBottom: theme.spacing.sm,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.warningTint,
      gap: 2,
    },
    queueHead: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs },
    emptyWrap: { flexGrow: 1 },
    footer: { paddingVertical: theme.spacing.lg },
  });
