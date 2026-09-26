import React, { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Icon } from '../../components/Icon';
import { StatusPill } from '../../components/StatusPill';
import { Chip } from '../../components/Chip';
import { SearchInput } from '../../components/SearchInput';
import { EmptyState } from '../../components/EmptyState';
import { MainStackParamList } from '../../navigation/types';
import { formatDateTime } from '../../utils/format';
import { StockTxType } from '../../types';
import { useApi } from '../../api/hooks';
import { getInventoryTransactions } from '../../api/inventory.api';
import { listMedicines } from '../../api/medicines.api';
import { listBatches } from '../../api/batches.api';

type Nav = NativeStackNavigationProp<MainStackParamList>;

const TX_LABEL: Record<StockTxType, string> = {
  purchase: 'Purchase In',
  sale: 'Sale Out',
  adjustment: 'Adjustment',
  'sale-return': 'Sale Return',
  'purchase-return': 'Purchase Return',
  disposal: 'Disposal',
};

const FILTERS: { key: 'all' | StockTxType; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'purchase', label: 'Purchases' },
  { key: 'sale', label: 'Sales' },
  { key: 'adjustment', label: 'Adjustments' },
  { key: 'disposal', label: 'Disposals' },
];

async function loadTransactions() {
  const [transactions, { items: medicines }, batches] = await Promise.all([
    getInventoryTransactions(),
    listMedicines({ limit: 500 }),
    listBatches(),
  ]);
  return { transactions, medById: new Map(medicines.map((m) => [m.id, m])), batchById: new Map(batches.map((b) => [b.id, b])) };
}

export const InventoryTransactionsScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | StockTxType>('all');

  const { data, loading, error, reload } = useApi(loadTransactions);

  const rows = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.transactions
      .filter((tx) => {
        const med = data.medById.get(tx.medicineId);
        const batch = data.batchById.get(tx.batchId);
        const matchesQuery =
          !q ||
          (med?.name.toLowerCase().includes(q) ?? false) ||
          (batch?.batchNo.toLowerCase().includes(q) ?? false) ||
          (tx.ref?.toLowerCase().includes(q) ?? false);
        const matchesFilter = filter === 'all' || tx.type === filter;
        return matchesQuery && matchesFilter;
      })
      .sort((a, b) => b.at.localeCompare(a.at));
  }, [data, query, filter]);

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
        title="Stock Transactions"
        subtitle="Every stock movement, newest first"
        onBack={() => navigation.goBack()}
      />
      <View style={styles.controls}>
        <SearchInput value={query} onChangeText={setQuery} placeholder="Search medicine, batch or ref..." />
        <View style={styles.chips}>
          {FILTERS.map((f) => (
            <Chip key={f.key} label={f.label} selected={filter === f.key} onPress={() => setFilter(f.key)} />
          ))}
        </View>
      </View>
      {error && !data ? (
        <EmptyState
          icon="alert-circle"
          title="Couldn't load transactions"
          message={error}
          actionLabel="Retry"
          onAction={reload}
        />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(tx) => tx.id}
          contentContainerStyle={styles.list}
          renderItem={({ item: tx }) => {
            const med = data?.medById.get(tx.medicineId);
            const batch = data?.batchById.get(tx.batchId);
            return (
              <Card style={styles.row}>
                <View style={[styles.txIcon, { backgroundColor: tx.qty >= 0 ? c.successLight : c.errorLight }]}>
                  <Icon name={tx.qty >= 0 ? 'arrow-down' : 'arrow-up'} size={16} color={tx.qty >= 0 ? c.success : c.error} />
                </View>
                <View style={styles.txTexts}>
                  <View style={styles.txTitleRow}>
                    <Text style={[styles.txTitle, { color: c.text }]} numberOfLines={1}>
                      {med?.name ?? tx.medicineId}
                    </Text>
                    <Text style={[styles.txQty, { color: tx.qty >= 0 ? c.success : c.error }]}>
                      {tx.qty >= 0 ? '+' : ''}{tx.qty}
                    </Text>
                  </View>
                  <Text style={[styles.txSub, { color: c.textSecondary }]} numberOfLines={1}>
                    {TX_LABEL[tx.type]} · Batch {batch?.batchNo ?? '—'}
                    {tx.ref ? ` · ${tx.ref}` : ''}
                  </Text>
                  <View style={styles.txMetaRow}>
                    <Text style={[styles.txMeta, { color: c.textDisabled }]}>{formatDateTime(tx.at)}</Text>
                    <Text style={[styles.txMeta, { color: c.textDisabled }]}>by {tx.by}</Text>
                  </View>
                </View>
              </Card>
            );
          }}
          ListEmptyComponent={
            <EmptyState icon="swap" title="No transactions" message="Adjust the filters to see more history." />
          }
        />
      )}
      <View style={styles.legendRow}>
        <StatusPill status="success" label="Stock In" />
        <StatusPill status="error" label="Stock Out" />
      </View>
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
    paddingBottom: 24,
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
    padding: 13,
  },
  txIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txTexts: {
    flex: 1,
  },
  txTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  txTitle: {
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 1,
  },
  txQty: {
    fontSize: 14,
    fontWeight: '800',
  },
  txSub: {
    fontSize: 12,
    marginTop: 2,
  },
  txMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 3,
  },
  txMeta: {
    fontSize: 11,
  },
  legendRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
});
