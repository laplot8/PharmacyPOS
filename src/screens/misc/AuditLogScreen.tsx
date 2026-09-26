import React, { useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { StatusPill } from '../../components/StatusPill';
import { SearchInput } from '../../components/SearchInput';
import { EmptyState } from '../../components/EmptyState';
import { MainStackParamList } from '../../navigation/types';
import { formatDateTime } from '../../utils/format';
import { useApi } from '../../api/hooks';
import { listAuditLogs } from '../../api/audit.api';

type Nav = NativeStackNavigationProp<MainStackParamList>;

const ACTION_TONE = (action: string): 'success' | 'warning' | 'error' | 'info' | 'neutral' => {
  const a = action.toLowerCase();
  if (a.includes('delete') || a.includes('reject') || a.includes('disposal') || a.includes('deactivate')) return 'error';
  if (a.includes('adjust') || a.includes('cancel')) return 'warning';
  if (a.includes('sale') || a.includes('receive') || a.includes('payment') || a.includes('create')) return 'success';
  if (a.includes('login') || a.includes('verify')) return 'info';
  return 'neutral';
};

export const AuditLogScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const [query, setQuery] = useState('');

  const { data, loading, error, reload } = useApi(() => listAuditLogs({ page: 1 }));

  const rows = (data ?? [])
    .filter((e) => {
      const q = query.trim().toLowerCase();
      return !q || e.action.toLowerCase().includes(q) || e.entity.toLowerCase().includes(q) || e.by.toLowerCase().includes(q);
    })
    .sort((a, b) => b.at.localeCompare(a.at));

  if (loading && !data) {
    return (
      <View style={[styles.flex, styles.center, { backgroundColor: c.background }]}>
        <ActivityIndicator color={c.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title="Audit Log" subtitle="Every critical action, traceable" onBack={() => navigation.goBack()} />
      <View style={styles.controls}>
        <SearchInput value={query} onChangeText={setQuery} placeholder="Search action, entity or user..." />
      </View>
      {error && !data ? (
        <EmptyState
          icon="alert-circle"
          title="Couldn't load audit log"
          message={error}
          actionLabel="Retry"
          onAction={reload}
        />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(e) => e.id}
          contentContainerStyle={styles.list}
          renderItem={({ item: e }) => (
            <Card style={styles.row}>
              <View style={styles.rowTop}>
                <StatusPill status={ACTION_TONE(e.action)} label={e.action} />
                <Text style={[styles.time, { color: c.textDisabled }]}>{formatDateTime(e.at)}</Text>
              </View>
              {e.entity ? (
                <Text style={[styles.entity, { color: c.text }]} numberOfLines={1}>{e.entity}</Text>
              ) : null}
              {e.details ? (
                <Text style={[styles.details, { color: c.textSecondary }]} numberOfLines={2}>{e.details}</Text>
              ) : null}
              <Text style={[styles.by, { color: c.textDisabled }]}>by {e.by}</Text>
            </Card>
          )}
          ListEmptyComponent={
            <EmptyState icon="history" title="No audit entries" message="System-tracked changes will appear here." />
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  controls: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  list: {
    padding: 16,
    paddingBottom: 32,
    gap: 10,
  },
  row: {
    padding: 13,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 8,
  },
  time: {
    fontSize: 10.5,
    fontWeight: '500',
  },
  entity: {
    fontSize: 14,
    fontWeight: '700',
  },
  details: {
    fontSize: 12,
    marginTop: 3,
    lineHeight: 16,
  },
  by: {
    fontSize: 11,
    marginTop: 5,
    fontWeight: '600',
  },
});
