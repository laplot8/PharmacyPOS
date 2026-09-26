import React, { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Avatar } from '../../components/Avatar';
import { DataRow } from '../../components/DataRow';
import { StatusPill } from '../../components/StatusPill';
import { SegmentedTabs } from '../../components/SegmentedTabs';
import { SectionHeader } from '../../components/SectionHeader';
import { EmptyState } from '../../components/EmptyState';
import { CustomerFormModal } from './CustomerFormModal';
import { MainStackParamList } from '../../navigation/types';
import { formatDate, formatMoney, timeAgo } from '../../utils/format';
import { useApi } from '../../api/hooks';
import { getCustomer, getCustomerHistory } from '../../api/customers.api';
import { listPrescriptions } from '../../api/prescriptions.api';

type Nav = NativeStackNavigationProp<MainStackParamList>;
type Tab = 'overview' | 'purchases' | 'prescriptions';

async function loadCustomerProfile(id: string) {
  const [customer, history, prescriptions] = await Promise.all([
    getCustomer(id),
    getCustomerHistory(id),
    listPrescriptions({ customerId: id }),
  ]);
  return { customer, history, prescriptions };
}

export const CustomerProfileScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<MainStackParamList, 'CustomerProfile'>>();
  const [tab, setTab] = useState<Tab>('overview');
  const [editOpen, setEditOpen] = useState(false);

  const { data, loading, error, reload } = useApi(() => loadCustomerProfile(route.params.id), [route.params.id]);

  if (loading && !data) {
    return (
      <View style={[styles.flex, styles.center, { backgroundColor: c.background }]}>
        <ActivityIndicator color={c.primary} />
      </View>
    );
  }

  if (!data || error) {
    return (
      <View style={[styles.flex, { backgroundColor: c.background }]}>
        <AppHeader title="Customer" onBack={() => navigation.goBack()} />
        <EmptyState
          icon="alert-circle"
          title={error ? "Couldn't load customer" : 'Customer not found'}
          message={error ?? undefined}
          onAction={error ? reload : () => navigation.goBack()}
          actionLabel={error ? 'Retry' : 'Go back'}
        />
      </View>
    );
  }

  const { customer, history, prescriptions } = data;
  const customerSales = history.sales;

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader
        title={customer.name}
        subtitle={customer.phone}
        onBack={() => navigation.goBack()}
        actions={
          <Pressable
            style={[styles.editBtn, { borderColor: c.border }]}
            onPress={() => setEditOpen(true)}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityLabel="Edit customer"
          >
            <Text style={[styles.editText, { color: c.primary }]}>Edit</Text>
          </Pressable>
        }
      />

      <Card style={styles.heroCard}>
        <Avatar name={customer.name} size={54} />
        <View style={styles.heroTexts}>
          <Text style={[styles.heroName, { color: c.text }]}>{customer.name}</Text>
          <Text style={[styles.heroSub, { color: c.textSecondary }]}>
            Customer since {formatDate(customer.createdAt)}
          </Text>
          <StatusPill status="warning" label={`${customer.loyaltyPoints} loyalty points`} withDot={false} />
        </View>
      </Card>

      <View style={styles.tabsWrap}>
        <SegmentedTabs
          tabs={[
            { key: 'overview', label: 'Overview' },
            { key: 'purchases', label: 'Purchases', count: customerSales.length },
            { key: 'prescriptions', label: 'Prescriptions', count: prescriptions.length },
          ]}
          active={tab}
          onChange={(k) => setTab(k as Tab)}
        />
      </View>

      {tab === 'overview' ? (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Card style={styles.card}>
            <SectionHeader title="Summary" />
            <View style={styles.statsRow}>
              <View style={[styles.stat, { backgroundColor: c.surfaceAlt }]}>
                <Text style={[styles.statValue, { color: c.text }]}>{history.totalOrders}</Text>
                <Text style={[styles.statLabel, { color: c.textSecondary }]}>Purchases</Text>
              </View>
              <View style={[styles.stat, { backgroundColor: c.surfaceAlt }]}>
                <Text style={[styles.statValue, { color: c.text }]}>{formatMoney(history.totalSpent, 0)}</Text>
                <Text style={[styles.statLabel, { color: c.textSecondary }]}>Total Spent</Text>
              </View>
              <View style={[styles.stat, { backgroundColor: c.warningLight }]}>
                <Text style={[styles.statValue, { color: c.warningText }]}>{customer.loyaltyPoints}</Text>
                <Text style={[styles.statLabel, { color: c.textSecondary }]}>Points</Text>
              </View>
            </View>
          </Card>
          <Card style={styles.card}>
            <SectionHeader title="Contact Info" />
            <DataRow label="Phone" value={customer.phone} />
            <DataRow label="Email" value={customer.email ?? '—'} />
            <DataRow label="Address" value={customer.address ?? '—'} />
          </Card>
        </ScrollView>
      ) : null}

      {tab === 'purchases' ? (
        <FlatList
          data={customerSales}
          keyExtractor={(s) => s.id}
          contentContainerStyle={styles.list}
          renderItem={({ item: s }) => (
            <Pressable onPress={() => navigation.navigate('SaleDetail', { id: s.id })} accessibilityRole="button">
              <Card style={styles.listRow}>
                <View style={styles.listTexts}>
                  <Text style={[styles.listTitle, { color: c.text }]}>{s.invoiceNo}</Text>
                  <Text style={[styles.listSub, { color: c.textSecondary }]}>
                    {s.items.length} items · {timeAgo(s.at)}
                  </Text>
                </View>
                <Text style={[styles.listTotal, { color: c.primaryDark }]}>{formatMoney(s.total)}</Text>
              </Card>
            </Pressable>
          )}
          ListEmptyComponent={<EmptyState icon="receipt" title="No purchases yet" />}
        />
      ) : null}

      {tab === 'prescriptions' ? (
        <FlatList
          data={prescriptions}
          keyExtractor={(p) => p.id}
          contentContainerStyle={styles.list}
          renderItem={({ item: p }) => (
            <Pressable onPress={() => navigation.navigate('PrescriptionDetail', { id: p.id })} accessibilityRole="button">
              <Card style={styles.listRow}>
                <View style={styles.listTexts}>
                  <View style={styles.rxTitleRow}>
                    <Text style={[styles.listTitle, { color: c.text }]} numberOfLines={1}>{p.doctor || 'No doctor listed'}</Text>
                    <StatusPill
                      status={p.status === 'verified' ? 'success' : p.status === 'pending' ? 'warning' : 'error'}
                      label={p.status}
                    />
                  </View>
                  <Text style={[styles.listSub, { color: c.textSecondary }]} numberOfLines={1}>
                    {formatDate(p.date)}
                  </Text>
                </View>
              </Card>
            </Pressable>
          )}
          ListEmptyComponent={<EmptyState icon="medical" title="No prescriptions" />}
        />
      ) : null}

      <CustomerFormModal
        visible={editOpen}
        customer={customer}
        onClose={() => setEditOpen(false)}
        onSaved={() => reload()}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  editBtn: {
    paddingHorizontal: 14,
    height: 38,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    marginHorizontal: 16,
    marginTop: 12,
    padding: 15,
  },
  heroTexts: {
    flex: 1,
    gap: 4,
  },
  heroName: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  heroSub: {
    fontSize: 12,
  },
  tabsWrap: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  card: {
    padding: 16,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  stat: {
    flex: 1,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 15,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 11,
    marginTop: 3,
  },
  list: {
    padding: 16,
    paddingBottom: 32,
    gap: 10,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
  },
  listTexts: {
    flex: 1,
  },
  listTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  listSub: {
    fontSize: 12,
    marginTop: 2,
  },
  listTotal: {
    fontSize: 14,
    fontWeight: '800',
  },
  rxTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
});
