import React, { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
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
import { listSales } from '../../api/sales.api';
import { listNotifications } from '../../api/notifications.api';
import { useApi } from '../../api/hooks';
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

  const { data, loading, error, reload } = useApi(async () => {
    const now = new Date();
    let from: string | undefined;
    if (range === 'today') {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      from = d.toISOString();
    } else if (range === '7d') {
      from = new Date(now.getTime() - 7 * 86_400_000).toISOString();
    }
    const cashierId = user?.role === 'cashier' ? user.id : undefined;
    const [salesRes, notifs] = await Promise.all([
      listSales({ from, cashierId, limit: 100 }),
      listNotifications(true),
    ]);
    return { sales: salesRes.items, unread: notifs.unreadCount };
  }, [range, user?.role, user?.id]);

  const rows = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.sales
      .filter((s) => {
        return (
          !q ||
          s.invoiceNo.toLowerCase().includes(q) ||
          (s.customerName ?? 'walk-in').toLowerCase().includes(q) ||
          s.cashierName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.at.localeCompare(a.at));
  }, [data, query]);

  const total = rows.reduce((s, x) => s + x.total, 0);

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
        title="Sales History"
        subtitle={`${rows.length} invoices · ${formatMoney(total, 0)}`}
        bellCount={data?.unread ?? 0}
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
      {error && !data ? (
        <EmptyState
          icon="alert-circle"
          title="Couldn't load sales"
          message={error}
          actionLabel="Retry"
          onAction={reload}
        />
      ) : (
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
