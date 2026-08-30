import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { StatusPill } from '../../components/StatusPill';
import { Chip } from '../../components/Chip';
import { Icon } from '../../components/Icon';
import { SearchInput } from '../../components/SearchInput';
import { EmptyState } from '../../components/EmptyState';
import { useAuth } from '../../auth/AuthContext';
import { MainStackParamList } from '../../navigation/types';
import { sales, unreadCount } from '../../data/store';
import { formatMoney, timeAgo } from '../../utils/format';
import { SaleStatus } from '../../types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

const TONE: Record<SaleStatus, 'success' | 'warning' | 'error'> = {
  completed: 'success',
  'partial-refund': 'warning',
  refunded: 'error',
};

const METHOD_ICON = { cash: 'cash', card: 'card', bank: 'bank', wallet: 'wallet' } as const;

export const SalesListScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [range, setRange] = useState<'all' | 'today' | '7d'>('7d');

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const now = Date.now();
    return sales
      .filter((s) => {
        const matchesQuery =
          !q ||
          s.invoiceNo.toLowerCase().includes(q) ||
          (s.customerName ?? 'walk-in').toLowerCase().includes(q) ||
          s.cashierName.toLowerCase().includes(q);
        const ageDays = (now - new Date(s.at).getTime()) / 86400000;
        const matchesRange =
          range === 'all' ||
          (range === 'today' && ageDays < 1) ||
          (range === '7d' && ageDays <= 7);
        const matchesRole = user?.role === 'admin' || s.cashierId === user?.id || user?.role !== 'cashier';
        return matchesQuery && matchesRange && matchesRole;
      })
      .sort((a, b) => b.at.localeCompare(a.at));
  }, [query, range, user?.id, user?.role]);

  const total = rows.reduce((s, x) => s + x.total, 0);

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader
        title="Sales History"
        subtitle={`${rows.length} invoices · ${formatMoney(total, 0)}`}
        bellCount={unreadCount()}
        onBellPress={() => navigation.navigate('Notifications')}
      />
      <View style={styles.controls}>
        <SearchInput value={query} onChangeText={setQuery} placeholder="Search invoice, customer or cashier..." />
        <View style={styles.chips}>
          <Chip label="Today" selected={range === 'today'} onPress={() => setRange('today')} />
          <Chip label="7 Days" selected={range === '7d'} onPress={() => setRange('7d')} />
          <Chip label="All Time" selected={range === 'all'} onPress={() => setRange('all')} />
          {user?.role === 'cashier' ? <Chip label="My Sales" selected onPress={() => undefined} /> : null}
        </View>
      </View>
      <FlatList
        data={rows}
        keyExtractor={(s) => s.id}
        contentContainerStyle={styles.list}
        renderItem={({ item: s }) => {
          const primaryPayment = s.payments[0];
          return (
            <Pressable onPress={() => navigation.navigate('SaleDetail', { id: s.id })} accessibilityRole="button">
              <Card style={styles.row}>
                <View style={[styles.rowIcon, { backgroundColor: c.primaryLight }]}>
                  <Icon name={METHOD_ICON[primaryPayment?.method ?? 'cash']} size={17} color={c.primary} />
                </View>
                <View style={styles.rowTexts}>
                  <View style={styles.titleRow}>
                    <Text style={[styles.rowTitle, { color: c.text }]}>{s.invoiceNo}</Text>
                    <StatusPill status={TONE[s.status]} label={s.status === 'completed' ? 'Completed' : s.status === 'refunded' ? 'Refunded' : 'Part Refund'} />
                  </View>
                  <Text style={[styles.rowSub, { color: c.textSecondary }]} numberOfLines={1}>
                    {s.customerName ?? 'Walk-in'} · {s.items.length} items · {timeAgo(s.at)}
                  </Text>
                </View>
                <Text style={[styles.total, { color: c.text }]}>{formatMoney(s.total)}</Text>
              </Card>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <EmptyState icon="receipt" title="No sales in this period" message="Completed invoices will appear here." />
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
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTexts: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  rowSub: {
    fontSize: 12,
    marginTop: 2,
  },
  total: {
    fontSize: 14,
    fontWeight: '800',
  },
});
