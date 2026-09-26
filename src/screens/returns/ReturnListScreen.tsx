import React, { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { StatusPill } from '../../components/StatusPill';
import { SegmentedTabs } from '../../components/SegmentedTabs';
import { FAB } from '../../components/FAB';
import { AppModal } from '../../components/AppModal';
import { EmptyState } from '../../components/EmptyState';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { useAuth } from '../../auth/AuthContext';
import { MainStackParamList } from '../../navigation/types';
import { formatMoney, timeAgo } from '../../utils/format';
import { ReturnStatus } from '../../types';
import { useApi } from '../../api/hooks';
import { listSaleReturns, listSales } from '../../api/sales.api';
import { listPurchaseReturns, listPurchases } from '../../api/purchases.api';

type Nav = NativeStackNavigationProp<MainStackParamList>;

const TONE: Record<ReturnStatus, 'success' | 'warning' | 'error'> = {
  approved: 'success',
  pending: 'warning',
  rejected: 'error',
};

interface ReturnRow {
  id: string;
  title: string;
  ref: string;
  units: number;
  amount: number;
  reason: string;
  by: string;
  at: string;
  status: ReturnStatus;
  kind: 'sale' | 'purchase';
}

async function loadReturns() {
  const [saleReturns, purchaseReturns, salesRes, purchases] = await Promise.all([
    listSaleReturns(),
    listPurchaseReturns(),
    listSales({ limit: 200 }),
    listPurchases(),
  ]);
  const invoiceById = new Map(salesRes.items.map((s) => [s.id, s.invoiceNo]));
  const poById = new Map(purchases.map((p) => [p.id, p.poNo]));

  const saleRows: ReturnRow[] = [...saleReturns]
    .sort((a, b) => b.at.localeCompare(a.at))
    .map((r) => ({
      id: r.id, title: r.returnNo, ref: invoiceById.get(r.saleId) ?? r.saleId,
      units: r.items.reduce((s, i) => s + i.qty, 0), amount: r.amount,
      reason: r.reason, by: r.by, at: r.at, status: r.status, kind: 'sale' as const,
    }));
  const purchaseRows: ReturnRow[] = [...purchaseReturns]
    .sort((a, b) => b.at.localeCompare(a.at))
    .map((r) => ({
      id: r.id, title: r.returnNo, ref: poById.get(r.purchaseId) ?? r.purchaseId,
      units: r.items.reduce((s, i) => s + i.qty, 0), amount: r.amount,
      reason: r.reason, by: r.by, at: r.at, status: r.status, kind: 'purchase' as const,
    }));
  return { saleRows, purchaseRows };
}

export const ReturnListScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const { user } = useAuth();
  const [tab, setTab] = useState<'sale' | 'purchase'>('sale');
  const [newOpen, setNewOpen] = useState(false);
  const isAdmin = user?.role === 'admin';

  const { data, loading, error, reload } = useApi(loadReturns);
  const rows = tab === 'sale' ? data?.saleRows ?? [] : data?.purchaseRows ?? [];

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
        title="Returns & Refunds"
        subtitle="Sale and purchase returns"
        onBack={() => navigation.goBack()}
      />
      <View style={styles.tabsWrap}>
        <SegmentedTabs
          tabs={[
            { key: 'sale', label: 'Sale Returns', count: data?.saleRows.length ?? 0 },
            { key: 'purchase', label: 'Purchase Returns', count: data?.purchaseRows.length ?? 0 },
          ]}
          active={tab}
          onChange={(k) => setTab(k as 'sale' | 'purchase')}
        />
      </View>

      {error && !data ? (
        <EmptyState
          icon="alert-circle"
          title="Couldn't load returns"
          message={error}
          actionLabel="Retry"
          onAction={reload}
        />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(r) => r.id}
          contentContainerStyle={styles.list}
          renderItem={({ item: r }) => (
            <Card style={styles.row}>
              <View style={[styles.rowIcon, { backgroundColor: r.kind === 'sale' ? c.primaryLight : c.warningLight }]}>
                <Icon name={r.kind === 'sale' ? 'receipt' : 'truck'} size={17} color={r.kind === 'sale' ? c.primary : c.warningText} />
              </View>
              <View style={styles.rowTexts}>
                <View style={styles.titleRow}>
                  <Text style={[styles.rowTitle, { color: c.text }]}>{r.title}</Text>
                  <StatusPill status={TONE[r.status]} label={r.status} />
                </View>
                <Text style={[styles.rowSub, { color: c.textSecondary }]} numberOfLines={1}>
                  {r.ref} · {r.units} units · {formatMoney(r.amount)}
                </Text>
                <Text style={[styles.rowMeta, { color: c.textDisabled }]} numberOfLines={1}>
                  {timeAgo(r.at)} · by {r.by} · {r.reason}
                </Text>
              </View>
            </Card>
          )}
          ListEmptyComponent={
            <EmptyState icon="undo" title="No returns found" message="No returns recorded in this category." />
          }
        />
      )}

      {isAdmin ? (
        <FAB icon="undo" label="New Return" onPress={() => setNewOpen(true)} />
      ) : null}

      <AppModal visible={newOpen} onClose={() => setNewOpen(false)}>
        <Text style={[styles.modalTitle, { color: c.text }]}>New Return</Text>
        <Text style={[styles.modalSub, { color: c.textSecondary }]}>What are you returning?</Text>
        <Pressable
          style={[styles.option, { borderColor: c.border }]}
          onPress={() => {
            setNewOpen(false);
            navigation.navigate('SaleReturn', {});
          }}
          accessibilityRole="button"
        >
          <Icon name="receipt" size={20} color={c.primary} />
          <View style={styles.optionTexts}>
            <Text style={[styles.optionTitle, { color: c.text }]}>Sale Return</Text>
            <Text style={[styles.optionSub, { color: c.textSecondary }]}>Customer returns items from an invoice</Text>
          </View>
          <Icon name="chevron-right" size={17} color={c.textDisabled} />
        </Pressable>
        <Pressable
          style={[styles.option, { borderColor: c.border }]}
          onPress={() => {
            setNewOpen(false);
            navigation.navigate('PurchaseReturn', {});
          }}
          accessibilityRole="button"
        >
          <Icon name="truck" size={20} color={c.primary} />
          <View style={styles.optionTexts}>
            <Text style={[styles.optionTitle, { color: c.text }]}>Purchase Return</Text>
            <Text style={[styles.optionSub, { color: c.textSecondary }]}>Return stock back to the supplier</Text>
          </View>
          <Icon name="chevron-right" size={17} color={c.textDisabled} />
        </Pressable>
        <Button title="Cancel" variant="ghost" onPress={() => setNewOpen(false)} />
      </AppModal>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  tabsWrap: {
    paddingHorizontal: 16,
    paddingTop: 12,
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
  rowMeta: {
    fontSize: 11,
    marginTop: 3,
  },
  empty: {
    textAlign: 'center',
    paddingVertical: 32,
    fontSize: 13.5,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  modalSub: {
    fontSize: 13,
    marginTop: 4,
    marginBottom: 14,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
  },
  optionTexts: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  optionSub: {
    fontSize: 12,
    marginTop: 2,
  },
});
