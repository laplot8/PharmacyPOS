import React, { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { StatusPill } from '../../components/StatusPill';
import { SearchInput } from '../../components/SearchInput';
import { EmptyState } from '../../components/EmptyState';
import { MainStackParamList } from '../../navigation/types';
import { auditEntries } from '../../data/store';
import { formatDateTime } from '../../utils/format';

type Nav = NativeStackNavigationProp<MainStackParamList>;

const ACTION_TONE = (action: string): 'success' | 'warning' | 'error' | 'info' | 'neutral' => {
  if (action.includes('Delete') || action.includes('Rejected') || action.includes('Disposal')) return 'error';
  if (action.includes('Adjustment') || action.includes('Cancelled')) return 'warning';
  if (action.includes('Sale') || action.includes('Received') || action.includes('Payment')) return 'success';
  if (action.includes('Login')) return 'info';
  return 'neutral';
};

export const AuditLogScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const [query, setQuery] = useState('');

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return auditEntries
      .filter(
        (e) =>
          !q ||
          e.action.toLowerCase().includes(q) ||
          e.entity.toLowerCase().includes(q) ||
          e.by.toLowerCase().includes(q),
      )
      .sort((a, b) => b.at.localeCompare(a.at));
  }, [query]);

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title="Audit Log" subtitle="Every critical action, traceable" onBack={() => navigation.goBack()} />
      <View style={styles.controls}>
        <SearchInput value={query} onChangeText={setQuery} placeholder="Search action, entity or user..." />
      </View>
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
            <Text style={[styles.entity, { color: c.text }]} numberOfLines={1}>{e.entity}</Text>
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
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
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
