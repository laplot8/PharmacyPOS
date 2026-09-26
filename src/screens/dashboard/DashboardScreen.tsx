import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Icon, IconName } from '../../components/Icon';
import { SectionHeader } from '../../components/SectionHeader';
import { Avatar } from '../../components/Avatar';
import { StatusPill } from '../../components/StatusPill';
import { EmptyState } from '../../components/EmptyState';
import { LineChart } from '../../components/charts/LineChart';
import { useAuth } from '../../auth/AuthContext';
import { MainStackParamList } from '../../navigation/types';
import { formatMoney, formatNumber, timeAgo } from '../../utils/format';
import { useApi } from '../../api/hooks';
import { reportsApi } from '../../api/reports.api';
import { getLowStock, getExpiringSoonBatches } from '../../api/inventory.api';
import { listSales } from '../../api/sales.api';
import { listNotifications } from '../../api/notifications.api';
import { Sale } from '../../types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

interface Kpi {
  key: string;
  label: string;
  value: string;
  sub?: string;
  icon: IconName;
  onPress?: () => void;
}

function startOfToday(): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

async function loadDashboard(userId: string, isAdmin: boolean) {
  const todayFrom = startOfToday();
  const sevenDaysFrom = new Date(Date.now() - 6 * 86_400_000).toISOString();

  const [trendRows, lowStock, expiring, recentSales, notifs, myTodaySalesRes] = await Promise.all([
    reportsApi.sales({ from: sevenDaysFrom }),
    getLowStock(),
    getExpiringSoonBatches(30),
    listSales({ limit: 5, ...(isAdmin ? {} : { }) }),
    listNotifications(true),
    isAdmin ? Promise.resolve(null) : listSales({ from: todayFrom, limit: 100 }),
  ]);

  const trendMap = new Map(trendRows.map((r) => [r._id, r.revenue]));
  const trendLabels: string[] = [];
  const trendValues: number[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86_400_000);
    const key = d.toISOString().slice(0, 10);
    trendLabels.push(d.toLocaleDateString('en-GB', { weekday: 'short' }));
    trendValues.push(trendMap.get(key) ?? 0);
  }

  const todayRow = trendRows.find((r) => r._id === todayFrom.slice(0, 10));

  let myTodayTotal = 0;
  let myTodayCount = 0;
  let myTodayUnits = 0;
  let cashToday = 0;
  let cardToday = 0;
  let mySales: Sale[] = [];
  if (myTodaySalesRes) {
    mySales = myTodaySalesRes.items.filter((s) => s.cashierId === userId);
    myTodayTotal = mySales.reduce((a, s) => a + s.total, 0);
    myTodayCount = mySales.length;
    myTodayUnits = mySales.reduce((a, s) => a + s.items.reduce((u, i) => u + i.qty, 0), 0);
    cashToday = mySales.reduce((a, s) => a + s.payments.filter((p) => p.method === 'cash').reduce((x, p) => x + p.amount, 0), 0);
    cardToday = mySales.reduce((a, s) => a + s.payments.filter((p) => p.method !== 'cash').reduce((x, p) => x + p.amount, 0), 0);
  }

  return {
    trendLabels,
    trendValues,
    todayTotal: todayRow?.revenue ?? 0,
    todayCount: todayRow?.orders ?? 0,
    low: lowStock,
    expiring,
    unread: notifs.unreadCount,
    recent: recentSales.items,
    myRecent: mySales.slice(0, 3),
    myTodayTotal,
    myTodayCount,
    myTodayUnits,
    cashToday,
    cardToday,
  };
}

export const DashboardScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const { user } = useAuth();
  const navigation = useNavigation<Nav>();
  const isAdmin = user?.role === 'admin';

  const { data, loading, error, reload } = useApi(() => loadDashboard(user!.id, isAdmin), [user?.id, isAdmin]);

  if (loading && !data) {
    return (
      <View style={[styles.flex, styles.center, { backgroundColor: c.background }]}>
        <ActivityIndicator color={c.primary} />
      </View>
    );
  }

  if (error && !data) {
    return (
      <View style={[styles.flex, { backgroundColor: c.background }]}>
        <AppHeader title="Dashboard" />
        <EmptyState
          icon="alert-circle"
          title="Couldn't load dashboard"
          message={error}
          actionLabel="Retry"
          onAction={reload}
        />
      </View>
    );
  }

  if (!data) return null;

  const kpis: Kpi[] = isAdmin
    ? [
        { key: 'sales', label: "Today's Sales", value: formatMoney(data.todayTotal), sub: `${data.todayCount} invoices`, icon: 'receipt' },
        { key: 'low', label: 'Low Stock', value: String(data.low.length), sub: 'items need reorder', icon: 'alert', onPress: () => navigation.navigate('LowStock') },
        { key: 'exp', label: 'Expiring Soon', value: String(data.expiring.length), sub: 'within 30 days', icon: 'clock', onPress: () => navigation.navigate('Expiry') },
        { key: 'cust', label: 'Transactions', value: formatNumber(data.todayCount), sub: 'completed today', icon: 'trending' },
      ]
    : [
        { key: 'mysales', label: 'My Sales Today', value: formatMoney(data.myTodayTotal), sub: `${data.myTodayCount} invoices`, icon: 'receipt' },
        { key: 'units', label: 'Items Sold', value: formatNumber(data.myTodayUnits), sub: 'in my shift today', icon: 'box' },
        { key: 'cash', label: 'Cash Collected', value: formatMoney(data.cashToday), sub: 'drawer total', icon: 'cash' },
        { key: 'digital', label: 'Digital Payments', value: formatMoney(data.cardToday), sub: 'card / bank / wallet', icon: 'card' },
      ];

  const quickActions: { key: string; label: string; icon: IconName; onPress: () => void }[] = [
    { key: 'sale', label: 'New Sale', icon: 'cart', onPress: () => navigation.navigate('POS') },
    ...(isAdmin
      ? [
          { key: 'purchase', label: 'New Purchase', icon: 'truck' as IconName, onPress: () => navigation.navigate('NewPurchase', {}) },
          { key: 'medicine', label: 'Add Medicine', icon: 'plus' as IconName, onPress: () => navigation.navigate('MedicineForm', {}) },
          { key: 'reports', label: 'Reports', icon: 'chart' as IconName, onPress: () => navigation.navigate('Reports') },
        ]
      : [
          { key: 'meds', label: 'Find Medicine', icon: 'search' as IconName, onPress: () => navigation.navigate('Medicines') },
          { key: 'customers', label: 'Customers', icon: 'user' as IconName, onPress: () => navigation.navigate('Customers') },
          { key: 'rx', label: 'Prescriptions', icon: 'medical' as IconName, onPress: () => navigation.navigate('Prescriptions') },
        ]),
  ];

  const gridRows = (list: Kpi[]) => {
    const rows: Kpi[][] = [];
    for (let i = 0; i < list.length; i += 2) rows.push(list.slice(i, i + 2));
    return rows;
  };

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader
        title="Dashboard"
        bellCount={data.unread}
        onBellPress={() => navigation.navigate('Notifications')}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.greetingRow}>
          <Avatar name={user?.name ?? 'P'} size={46} />
          <View style={styles.greetingTexts}>
            <Text style={[styles.greeting, { color: c.text }]}>
              {greeting()}, {user?.name.split(' ')[0]}
            </Text>
            <Text style={[styles.date, { color: c.textSecondary }]}>
              {isAdmin ? 'Pharmacy overview' : 'Your shift overview'} ·{' '}
              {new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}
            </Text>
          </View>
        </View>

        <View>
          {gridRows(kpis).map((row, ri) => (
            <View key={ri} style={styles.gridRow}>
              {row.map((k) => {
                const inner = (
                  <Card style={styles.gridCard}>
                    <View style={styles.kpiTop}>
                      <View style={[styles.kpiIcon, { backgroundColor: c.primaryLight }]}>
                        <Icon name={k.icon} size={19} color={c.primary} />
                      </View>
                      {k.sub ? (
                        <Text style={[styles.kpiSub, { color: c.textSecondary }]} numberOfLines={1}>{k.sub}</Text>
                      ) : null}
                    </View>
                    <Text style={[styles.kpiValue, { color: c.text }]} numberOfLines={1}>{k.value}</Text>
                    <Text style={[styles.kpiLabel, { color: c.textSecondary }]}>{k.label}</Text>
                  </Card>
                );
                return k.onPress ? (
                  <Pressable key={k.key} style={styles.flex} onPress={k.onPress} accessibilityRole="button">
                    {inner}
                  </Pressable>
                ) : (
                  <View key={k.key} style={styles.flex}>{inner}</View>
                );
              })}
            </View>
          ))}
        </View>

        {isAdmin ? (
          <>
            <Card style={styles.card}>
              <SectionHeader title="Sales Trend" actionLabel="Reports" onAction={() => navigation.navigate('Reports')} />
              <LineChart data={data.trendValues} labels={data.trendLabels} />
            </Card>

            <Card style={styles.card}>
              <SectionHeader
                title="Alerts"
                actionLabel="See all"
                onAction={() => navigation.navigate('Notifications')}
              />
              <View style={styles.alertList}>
                {data.low.slice(0, 2).map((m) => (
                  <Pressable key={m.medicineId} onPress={() => navigation.navigate('LowStock')} accessibilityRole="button">
                    <View style={styles.alertRow}>
                      <View style={[styles.alertIcon, { backgroundColor: c.warningLight }]}>
                        <Icon name="alert" size={16} color={c.warningText} />
                      </View>
                      <Text style={[styles.alertText, { color: c.text }]} numberOfLines={1}>
                        {m.name} — {m.currentStock} left (min {m.lowStockThreshold})
                      </Text>
                      <StatusPill status="warning" label="Low" />
                    </View>
                  </Pressable>
                ))}
                {data.expiring.slice(0, 1).map((b) => (
                  <Pressable key={b.id} onPress={() => navigation.navigate('Expiry')} accessibilityRole="button">
                    <View style={styles.alertRow}>
                      <View style={[styles.alertIcon, { backgroundColor: c.errorLight }]}>
                        <Icon name="clock" size={16} color={c.error} />
                      </View>
                      <Text style={[styles.alertText, { color: c.text }]} numberOfLines={1}>
                        Batch {b.batchNo} expiring soon
                      </Text>
                      <StatusPill status="error" label="Expiring" />
                    </View>
                  </Pressable>
                ))}
                {data.low.length === 0 && data.expiring.length === 0 ? (
                  <Text style={[styles.emptyAlerts, { color: c.textSecondary }]}>All stock levels are healthy.</Text>
                ) : null}
              </View>
            </Card>
          </>
        ) : (
          <Card style={styles.card}>
            <SectionHeader title="Shift Summary" />
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: c.textSecondary }]}>Cash in drawer</Text>
              <Text style={[styles.summaryValue, { color: c.text }]}>{formatMoney(data.cashToday)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: c.textSecondary }]}>Digital received</Text>
              <Text style={[styles.summaryValue, { color: c.text }]}>{formatMoney(data.cardToday)}</Text>
            </View>
            <View style={[styles.summaryRow, styles.summaryRowLast]}>
              <Text style={[styles.summaryLabel, { color: c.textSecondary }]}>Invoices today</Text>
              <Text style={[styles.summaryValue, { color: c.text }]}>{data.myTodayCount}</Text>
            </View>
          </Card>
        )}

        <View>
          <SectionHeader title="Quick Actions" />
          <View>
            {gridRows(
              quickActions.map((a) => ({ ...a, value: a.label, key: a.key, label: a.label })),
            ).map((row, ri) => (
              <View key={ri} style={styles.gridRow}>
                {row.map((a) => (
                  <Pressable key={a.key} style={styles.flex} onPress={a.onPress} accessibilityRole="button">
                    <Card style={styles.actionCard}>
                      <View style={[styles.actionIcon, { backgroundColor: c.primaryLight }]}>
                        <Icon name={a.icon} size={20} color={c.primary} />
                      </View>
                      <Text style={[styles.actionLabel, { color: c.text }]}>{a.label}</Text>
                    </Card>
                  </Pressable>
                ))}
              </View>
            ))}
          </View>
        </View>

        <View style={styles.card}>
          <SectionHeader
            title="Recent Sales"
            actionLabel="See all"
            onAction={() => navigation.navigate('Sales')}
          />
          {(isAdmin ? data.recent : data.myRecent).map((s) => (
            <Pressable
              key={s.id}
              onPress={() => navigation.navigate('SaleDetail', { id: s.id })}
              accessibilityRole="button"
            >
              <View style={styles.saleRow}>
                <View style={[styles.saleIcon, { backgroundColor: c.primaryLight }]}>
                  <Icon name="receipt" size={17} color={c.primary} />
                </View>
                <View style={styles.saleTexts}>
                  <Text style={[styles.saleTitle, { color: c.text }]}>
                    {s.invoiceNo} · {s.customerName ?? 'Walk-in'}
                  </Text>
                  <Text style={[styles.saleSub, { color: c.textSecondary }]}>
                    {s.items.length} items · {timeAgo(s.at)}
                  </Text>
                </View>
                <Text style={[styles.saleTotal, { color: c.text }]}>{formatMoney(s.total)}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  errorText: { textAlign: 'center', paddingHorizontal: 24 },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 18,
  },
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 4,
  },
  greetingTexts: {
    flex: 1,
  },
  greeting: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  date: {
    fontSize: 12.5,
    marginTop: 2,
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
  kpiTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 6,
  },
  kpiIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiSub: {
    fontSize: 10.5,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
  },
  kpiValue: {
    fontSize: 20,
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
  alertList: {
    gap: 4,
  },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 7,
  },
  alertIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
  },
  emptyAlerts: {
    fontSize: 13,
    paddingVertical: 8,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(226, 232, 240, 0.7)',
  },
  summaryLabel: {
    fontSize: 13.5,
  },
  summaryValue: {
    fontSize: 15,
    fontWeight: '700',
  },
  summaryRowLast: {
    borderBottomWidth: 0,
  },
  actionCard: {
    flex: 1,
    padding: 14,
  },
  actionIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  actionLabel: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  saleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 9,
  },
  saleIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saleTexts: {
    flex: 1,
  },
  saleTitle: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  saleSub: {
    fontSize: 11.5,
    marginTop: 1,
  },
  saleTotal: {
    fontSize: 13.5,
    fontWeight: '800',
  },
});
