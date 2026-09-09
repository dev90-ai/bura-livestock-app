/**
 * Administrator — the audit log.
 *
 * Every action, with the actor, their role, what they touched and when.
 * Filterable by role, because "what did the vet officers do today" is the
 * question an administrator actually asks.
 *
 * Insert-only: update and delete are revoked at the database level, so not
 * even an administrator can rewrite this. The screen says so, because a log
 * nobody believes is untamperable is not worth keeping.
 */

import { AUDIT, type AuditRow } from '@/api/mock/records';
import { EmptyState } from '@/components/ui/EmptyState';
import { FilterChips, ScreenHeader, SearchBar } from '@/components/ui/ListKit';
import { RecordRow } from '@/components/ui/RecordRow';
import { Text } from '@/components/ui/Text';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import { UserRole, roleSpec, type Theme } from '@bura/core';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet, View } from 'react-native';

type Filter = 'ALL' | UserRole;

const ACTION_ICON: Readonly<Record<string, keyof typeof Ionicons.glyphMap>> = {
  'Registered animal': 'add-circle',
  'Verified animal health': 'shield-checkmark',
  'Placed offer': 'chatbubble-ellipses',
  'Accepted offer': 'checkmark-circle',
  'Received animal at facility': 'enter',
  'Created meat batch': 'cube',
  'Flagged animal': 'flag',
  'Approved business verification': 'shield-half',
  'Requested movement permit': 'navigate',
  'Submitted business documents': 'document-attach',
};

export default function AdminActivity() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('ALL');

  const counts = useMemo(
    () => ({
      ALL: AUDIT.length,
      FARMER: AUDIT.filter((a) => a.role === UserRole.FARMER).length,
      TRADER: AUDIT.filter((a) => a.role === UserRole.TRADER).length,
      VET_OFFICER: AUDIT.filter((a) => a.role === UserRole.VET_OFFICER).length,
      PROCESSOR: AUDIT.filter((a) => a.role === UserRole.PROCESSOR).length,
      ADMIN: AUDIT.filter((a) => a.role === UserRole.ADMIN).length,
    }),
    [],
  );

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return AUDIT.filter((row) => {
      if (needle !== '') {
        const hay = [row.actor, row.action, row.subject].join(' ').toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return filter === 'ALL' || row.role === filter;
    });
  }, [query, filter]);

  return (
    <View style={styles.root}>
      <ScreenHeader title="Activity" subtitle="Audit log · today" />

      <View style={styles.controls}>
        <SearchBar
          value={query}
          onChangeText={setQuery}
          placeholder="Search by person, action or record"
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
            { value: UserRole.ADMIN, label: 'Admin', count: counts.ADMIN },
          ]}
        />
      </View>

      <FlatList
        data={visible}
        keyExtractor={(row) => row.id}
        renderItem={({ item }) => <AuditListRow row={item} />}
        contentContainerStyle={visible.length === 0 ? styles.emptyWrap : undefined}
        ListEmptyComponent={
          <EmptyState
            icon="pulse-outline"
            title="Nothing matches"
            description="Try a different person, action or role."
          />
        }
        ListFooterComponent={
          <View style={styles.note}>
            <Ionicons name="lock-closed" size={14} color={theme.colors.textMuted} />
            <Text variant="caption" color="secondary" style={styles.noteText}>
              This log is insert-only. Update and delete are revoked at the database level, so
              nobody — including an administrator — can alter or remove an entry once written.
            </Text>
          </View>
        }
      />
    </View>
  );

  function AuditListRow({ row }: { row: AuditRow }) {
    const spec = roleSpec(row.role);
    return (
      <RecordRow
        title={row.action}
        subtitle={row.subject}
        meta={`${row.actor} · ${t(spec.titleKey)}`}
        icon={ACTION_ICON[row.action] ?? 'ellipse'}
        tone={row.tone}
        value={row.time}
        showChevron={false}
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
    emptyWrap: { flexGrow: 1 },
    note: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
      margin: theme.screenPadding,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.surfaceSelected,
    },
    noteText: { flex: 1 },
  });
