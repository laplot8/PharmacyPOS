import React, { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { SearchInput } from '../../components/SearchInput';
import { StatusPill } from '../../components/StatusPill';
import { Chip } from '../../components/Chip';
import { EmptyState } from '../../components/EmptyState';
import { MainStackParamList } from '../../navigation/types';
import { daysUntil, formatDate } from '../../utils/format';
import { useApi } from '../../api/hooks';
import { listBatches } from '../../api/batches.api';
import { listMedicines } from '../../api/medicines.api';
import { listNotifications } from '../../api/notifications.api';

type Nav = NativeStackNavigationProp<MainStackParamList>;
type Filter = 'all' | 'low' | 'expiring' | 'expired';

async function loadBatches() {
  const [batches, { items: medicines }, notifs] = await Promise.all([
    listBatches(),
    listMedicines({ limit: 500 }),
    listNotifications(true),
  ]);
  return { batches, medicines, unread: notifs.unreadCount };
}

export const BatchListScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const { data, loading, error, reload } = useApi(loadBatches);

  const rows = useMemo(() => {
    if (!data) return [];
    const medById = new Map(data.medicines.map((m) => [m.id, m]));
    const q = query.trim().toLowerCase();
    return data.batches
      .map((b) => ({ batch: b, medicine: medById.get(b.medicineId) }))
      .filter((r) => !!r.medicine)
      .filter((r) => {
        const medName = r.medicine!.name.toLowerCase();
        const batchNo = r.batch.batchNo.toLowerCase();
        const matchesQuery = !q || medName.includes(q) || batchNo.includes(q);
        const days = daysUntil(r.batch.expiry);
        const matchesFilter =
          filter === 'all' ||
          (filter === 'expired' && days < 0) ||
          (filter === 'expiring' && days >= 0 && days <= 30) ||
          (filter === 'low' && r.batch.quantity <= r.medicine!.minStockLevel / 2);
        return matchesQuery && matchesFilter;
      })
      .sort((a, b) => a.batch.expiry.localeCompare(b.batch.expiry));
  }, [data, query, filter]);

  const pill = (days: number) =>
    days < 0 ? <StatusPill status="error" label="Expired" /> :
    days <= 30 ? <StatusPill status="error" label={`${days}d left`} /> :
    days <= 90 ? <StatusPill status="warning" label={`${days}d left`} /> :
    <StatusPill status="success" label="Fresh" />;

  if (loading && !data) {
    return (
      <View style={[styles.flex, styles.center, { backgroundColor: c.background }]}>
        <ActivityIndicator color={c.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader
        title="Batches"
        subtitle={data ? `${data.batches.length} batches tracked` : undefined}
        onBack={() => navigation.goBack()}
        bellCount={data?.unread ?? 0}
        onBellPress={() => navigation.navigate('Notifications')}
      />
      <View style={styles.controls}>
        <SearchInput value={query} onChangeText={setQuery} placeholder="Search medicine or batch no..." />
        <View style={styles.chips}>
          {(['all', 'expiring', 'expired', 'low'] as Filter[]).map((f) => (
            <Chip
              key={f}
              label={f === 'all' ? 'All' : f === 'expiring' ? 'Expiring 30d' : f === 'expired' ? 'Expired' : 'Low Qty'}
              selected={filter === f}
              onPress={() => setFilter(f)}
            />
          ))}
        </View>
      </View>
      {error && !data ? (
        <EmptyState
          icon="alert-circle"
          title="Couldn't load batches"
          message={error}
          actionLabel="Retry"
          onAction={reload}
        />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(r) => r.batch.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <Pressable onPress={() => navigation.navigate('BatchDetail', { id: item.batch.id })} accessibilityRole="button">
              <Card style={styles.row}>
                <View style={[styles.rowIcon, { backgroundColor: c.primaryLight }]}>
                  <Text style={[styles.rowIconText, { color: c.primaryDark }]}>
                    {item.medicine!.name.slice(0, 2).toUpperCase()}
                  </Text>
                </View>
                <View style={styles.rowTexts}>
                  <Text style={[styles.rowTitle, { color: c.text }]} numberOfLines={1}>
                    {item.medicine!.name} · {item.batch.batchNo}
                  </Text>
                  <Text style={[styles.rowSub, { color: c.textSecondary }]}>
                    {item.batch.quantity} units · Exp {formatDate(item.batch.expiry)}
                  </Text>
                </View>
                {pill(daysUntil(item.batch.expiry))}
              </Card>
            </Pressable>
          )}
          ListEmptyComponent={
            <EmptyState icon="layers" title="No batches found" message="Try a different search or filter." />
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  errorText: { textAlign: 'center', paddingHorizontal: 24, paddingTop: 24 },
  controls: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 10,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  list: {
    padding: 16,
    paddingBottom: 32,
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowIconText: {
    fontSize: 14,
    fontWeight: '800',
  },
  rowTexts: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  rowSub: {
    fontSize: 12,
    marginTop: 2,
  },
});
