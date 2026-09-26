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
import { FAB } from '../../components/FAB';
import { EmptyState } from '../../components/EmptyState';
import { useAuth } from '../../auth/AuthContext';
import { MainStackParamList } from '../../navigation/types';
import { formatDate, formatMoney } from '../../utils/format';
import { PurchaseStatus } from '../../types';
import { useApi } from '../../api/hooks';
import { listPurchases } from '../../api/purchases.api';
import { listNotifications } from '../../api/notifications.api';

type Nav = NativeStackNavigationProp<MainStackParamList>;

const STATUS_TONE: Record<PurchaseStatus, 'success' | 'warning' | 'info' | 'error' | 'neutral'> = {
  received: 'success',
  ordered: 'warning',
  draft: 'neutral',
  cancelled: 'error',
};

async function loadPurchases() {
  const [purchases, notifs] = await Promise.all([listPurchases(), listNotifications(true)]);
  return { purchases, unread: notifs.unreadCount };
}

export const PurchaseListScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'all' | PurchaseStatus>('all');

  const { data, loading, error, reload } = useApi(loadPurchases);
  const purchases = data?.purchases ?? [];

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return purchases
      .filter((p) => {
        const matchesQuery =
          !q || p.poNo.toLowerCase().includes(q) || p.supplierName.toLowerCase().includes(q);
        const matchesStatus = status === 'all' || p.status === status;
        return matchesQuery && matchesStatus;
      })
      .sort((a, b) => b.at.localeCompare(a.at));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, query, status]);

  const counts = {
    all: purchases.length,
    draft: purchases.filter((p) => p.status === 'draft').length,
    received: purchases.filter((p) => p.status === 'received').length,
    cancelled: purchases.filter((p) => p.status === 'cancelled').length,
  };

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
        title="Purchases"
        subtitle="Purchase orders from suppliers"
        bellCount={data?.unread ?? 0}
        onBellPress={() => navigation.navigate('Notifications')}
      />
      <View style={styles.controls}>
        <SearchInput value={query} onChangeText={setQuery} placeholder="Search PO number or supplier..." />
        <View style={styles.chips}>
          <Chip label={`All (${counts.all})`} selected={status === 'all'} onPress={() => setStatus('all')} />
          <Chip label={`Draft (${counts.draft})`} selected={status === 'draft'} onPress={() => setStatus('draft')} />
          <Chip label={`Received (${counts.received})`} selected={status === 'received'} onPress={() => setStatus('received')} />
          <Chip label={`Cancelled (${counts.cancelled})`} selected={status === 'cancelled'} onPress={() => setStatus('cancelled')} />
        </View>
      </View>

      {error && !data ? (
        <EmptyState
          icon="alert-circle"
          title="Couldn't load purchases"
          message={error}
          actionLabel="Retry"
          onAction={reload}
        />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(p) => p.id}
          contentContainerStyle={styles.list}
          renderItem={({ item: p }) => (
            <Pressable onPress={() => navigation.navigate('PurchaseDetail', { id: p.id })} accessibilityRole="button">
              <Card style={styles.row}>
                <View style={styles.rowTexts}>
                  <View style={styles.titleRow}>
                    <Text style={[styles.rowTitle, { color: c.text }]}>{p.poNo}</Text>
                    <StatusPill status={STATUS_TONE[p.status]} label={p.status} />
                  </View>
                  <Text style={[styles.rowSub, { color: c.textSecondary }]} numberOfLines={1}>
                    {p.supplierName} · {p.items.length} items · {formatDate(p.at)}
                  </Text>
                </View>
                <Text style={[styles.total, { color: c.primaryDark }]}>{formatMoney(p.total, 0)}</Text>
              </Card>
            </Pressable>
          )}
          ListEmptyComponent={
            <EmptyState icon="truck" title="No purchase orders" message="Create one to restock your shelves." />
          }
        />
      )}

      {user?.role === 'admin' ? (
        <FAB onPress={() => navigation.navigate('NewPurchase', {})} label="New PO" />
      ) : null}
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
    paddingBottom: 110,
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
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
    fontSize: 14.5,
    fontWeight: '800',
  },
  rowSub: {
    fontSize: 12,
    marginTop: 3,
  },
  total: {
    fontSize: 14.5,
    fontWeight: '800',
  },
});
