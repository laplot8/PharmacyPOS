import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Icon, IconName } from '../../components/Icon';
import { SectionHeader } from '../../components/SectionHeader';
import { EmptyState } from '../../components/EmptyState';
import { DonutChart } from '../../components/charts/DonutChart';
import { MainStackParamList } from '../../navigation/types';
import { formatMoney, formatNumber } from '../../utils/format';
import { useApi } from '../../api/hooks';
import { getInventoryOverview, getExpiredBatches, getExpiringSoonBatches, getLowStock } from '../../api/inventory.api';
import { listMedicines } from '../../api/medicines.api';
import { categoriesApi } from '../../api/catalog.api';
import { listNotifications } from '../../api/notifications.api';

type Nav = NativeStackNavigationProp<MainStackParamList>;

const PALETTE = ['#15803D', '#0369A1', '#F59E0B', '#8B5CF6', '#DC2626', '#0D9488', '#64748B', '#DB2777', '#CA8A04'];

async function loadInventoryStats() {
  const [overview, { items: medicines }, categories, low, expiring, expired, notifs] = await Promise.all([
    getInventoryOverview(),
    listMedicines({ limit: 500 }),
    categoriesApi.list(),
    getLowStock(),
    getExpiringSoonBatches(30),
    getExpiredBatches(),
    listNotifications(true),
  ]);

  const medById = new Map(medicines.map((m) => [m.id, m]));
  const totalUnits = overview.reduce((s, r) => s + r.totalStock, 0);
  const stockValue = overview.reduce((s, r) => s + r.stockValue, 0);

  const byCategory = categories
    .map((cat, i) => ({
      label: cat.name,
      value: Math.round(
        overview.filter((r) => medById.get(r.medicineId)?.categoryId === cat.id).reduce((s, r) => s + r.stockValue, 0),
      ),
      color: PALETTE[i % PALETTE.length],
    }))
    .filter((s) => s.value > 0)
    .sort((a, b) => b.value - a.value);

  return {
    skus: medicines.length,
    totalUnits,
    stockValue,
    low: low.length,
    expiring: expiring.length,
    expired: expired.length,
    byCategory,
    unread: notifs.unreadCount,
  };
}

export const InventoryScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const { data: stats, loading, error, reload } = useApi(loadInventoryStats);

  if (loading && !stats) {
    return (
      <View style={[styles.flex, styles.center, { backgroundColor: c.background }]}>
        <ActivityIndicator color={c.primary} />
      </View>
    );
  }
  if (!stats) {
    return (
      <View style={[styles.flex, { backgroundColor: c.background }]}>
        <AppHeader title="Inventory" subtitle="Stock health at a glance" />
        <EmptyState
          icon="alert-circle"
          title="Couldn't load inventory"
          message={error ?? 'Something went wrong. Please try again.'}
          actionLabel="Retry"
          onAction={reload}
        />
      </View>
    );
  }

  const links: { key: string; label: string; icon: IconName; sub: string; badge?: number; badgeTone?: 'warning' | 'error'; onPress: () => void }[] = [
    { key: 'batches', label: 'Batches', icon: 'layers', sub: 'Track every stock batch', onPress: () => navigation.navigate('Batches') },
    { key: 'tx', label: 'Transactions', icon: 'swap', sub: 'Full stock movement history', onPress: () => navigation.navigate('InventoryTransactions') },
    { key: 'expiry', label: 'Expiry Management', icon: 'clock', sub: 'Expired & expiring soon', badge: stats.expiring + stats.expired, badgeTone: 'error', onPress: () => navigation.navigate('Expiry') },
    { key: 'low', label: 'Low Stock', icon: 'alert', sub: 'Below minimum level', badge: stats.low, badgeTone: 'warning', onPress: () => navigation.navigate('LowStock') },
    { key: 'barcode', label: 'Barcodes', icon: 'barcode', sub: 'Print & manage labels', onPress: () => navigation.navigate('BarcodeManage') },
  ];

  const kpis = [
    { label: 'Total SKUs', value: formatNumber(stats.skus), icon: 'pharmacy' as IconName },
    { label: 'Units in Stock', value: formatNumber(stats.totalUnits), icon: 'box' as IconName },
    { label: 'Stock Value', value: formatMoney(Math.round(stats.stockValue), 0), icon: 'money' as IconName },
  ];

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader
        title="Inventory"
        subtitle="Stock health at a glance"
        bellCount={stats.unread}
        onBellPress={() => navigation.navigate('Notifications')}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View>
          {kpis.map((k, i) => (
            <React.Fragment key={k.label}>
              {i % 2 === 0 ? (
                <View style={styles.gridRow}>
                  {[kpis[i], kpis[i + 1]].filter(Boolean).map((item) => (
                    <Card key={item.label} style={styles.gridCard}>
                      <View style={[styles.kpiIcon, { backgroundColor: c.primaryLight }]}>
                        <Icon name={item.icon} size={19} color={c.primary} />
                      </View>
                      <Text style={[styles.kpiValue, { color: c.text }]} numberOfLines={1}>{item.value}</Text>
                      <Text style={[styles.kpiLabel, { color: c.textSecondary }]}>{item.label}</Text>
                    </Card>
                  ))}
                  {i + 1 >= kpis.length ? <View style={styles.flex1} /> : null}
                </View>
              ) : null}
            </React.Fragment>
          ))}
        </View>

        <Card style={styles.card}>
          <SectionHeader title="Stock Value by Category" />
          <DonutChart segments={stats.byCategory} centerLabel={formatMoney(Math.round(stats.stockValue), 0)} />
        </Card>

        <SectionHeader title="Inventory Tools" />
        {links.map((link) => (
          <Pressable key={link.key} onPress={link.onPress} accessibilityRole="button">
            <Card style={styles.linkRow}>
              <View style={[styles.linkIcon, { backgroundColor: c.primaryLight }]}>
                <Icon name={link.icon} size={19} color={c.primary} />
              </View>
              <View style={styles.linkTexts}>
                <Text style={[styles.linkTitle, { color: c.text }]}>{link.label}</Text>
                <Text style={[styles.linkSub, { color: c.textSecondary }]}>{link.sub}</Text>
              </View>
              {link.badge ? (
                <View style={[styles.linkBadge, { backgroundColor: link.badgeTone === 'error' ? c.error : c.warningText }]}>
                  <Text style={styles.linkBadgeText}>{link.badge}</Text>
                </View>
              ) : null}
              <Icon name="chevron-right" size={17} color={c.textDisabled} />
            </Card>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flex1: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  gridCard: {
    flex: 1,
    padding: 14,
  },
  kpiIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  kpiValue: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  kpiLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  card: {
    padding: 16,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    marginBottom: 10,
  },
  linkIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkTexts: {
    flex: 1,
  },
  linkTitle: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  linkSub: {
    fontSize: 12,
    marginTop: 1,
  },
  linkBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  linkBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
});
