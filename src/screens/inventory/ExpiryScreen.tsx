import React, { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { SegmentedTabs } from '../../components/SegmentedTabs';
import { StatusPill } from '../../components/StatusPill';
import { EmptyState } from '../../components/EmptyState';
import { useAuth } from '../../auth/AuthContext';
import { MainStackParamList } from '../../navigation/types';
import { daysUntil, formatDate, formatMoney } from '../../utils/format';
import { Batch } from '../../types';
import { useApi } from '../../api/hooks';
import { getExpiredBatches, getExpiringSoonBatches } from '../../api/inventory.api';
import { listMedicines } from '../../api/medicines.api';
import { listNotifications } from '../../api/notifications.api';

type Nav = NativeStackNavigationProp<MainStackParamList>;
type Tab = 'expired' | '30' | '90';

async function loadExpiryData() {
  const [expired, exp90, { items: medicines }, notifs] = await Promise.all([
    getExpiredBatches(),
    getExpiringSoonBatches(90),
    listMedicines({ limit: 500 }),
    listNotifications(true),
  ]);
  const exp30 = exp90.filter((b) => daysUntil(b.expiry) <= 30);
  return { expired, exp30, exp90, medById: new Map(medicines.map((m) => [m.id, m])), unread: notifs.unreadCount };
}

export const ExpiryScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>('expired');

  const { data, loading, error, reload } = useApi(loadExpiryData);

  if (loading && !data) {
    return (
      <View style={[styles.flex, styles.center, { backgroundColor: c.background }]}>
        <ActivityIndicator color={c.primary} />
      </View>
    );
  }
  if (!data) {
    return (
      <View style={[styles.flex, { backgroundColor: c.background }]}>
        <AppHeader title="Expiry Management" onBack={() => navigation.goBack()} />
        <EmptyState
          icon="alert-circle"
          title="Couldn't load expiry data"
          message={error ?? 'Something went wrong. Please try again.'}
          actionLabel="Retry"
          onAction={reload}
        />
      </View>
    );
  }

  const rows: Batch[] = tab === 'expired' ? data.expired : tab === '30' ? data.exp30 : data.exp90;
  const disposalValue = rows.reduce((s, b) => s + b.quantity * b.purchasePrice, 0);

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader
        title="Expiry Management"
        subtitle="FEFO enforced — expired sales are blocked"
        onBack={() => navigation.goBack()}
        bellCount={data.unread}
        onBellPress={() => navigation.navigate('Notifications')}
      />
      <View style={styles.tabs}>
        <SegmentedTabs
          tabs={[
            { key: 'expired', label: 'Expired', count: data.expired.length },
            { key: '30', label: 'Expiring 30d', count: data.exp30.length },
            { key: '90', label: 'Expiring 90d', count: data.exp90.length },
          ]}
          active={tab}
          onChange={(k) => setTab(k as Tab)}
        />
      </View>

      <FlatList
        data={rows}
        keyExtractor={(b) => b.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          rows.length > 0 ? (
            <View style={[styles.summary, { backgroundColor: tab === 'expired' ? c.errorLight : c.warningLight }]}>
              <Text style={[styles.summaryText, { color: tab === 'expired' ? c.error : c.warningText }]}>
                {rows.length} batches · {rows.reduce((s, b) => s + b.quantity, 0)} units at risk
              </Text>
              <Text style={[styles.summarySub, { color: tab === 'expired' ? c.error : c.warningText }]}>
                Stock value {formatMoney(disposalValue, 0)}
              </Text>
            </View>
          ) : undefined
        }
        renderItem={({ item: b }) => {
          const med = data.medById.get(b.medicineId);
          const days = daysUntil(b.expiry);
          return (
            <Pressable onPress={() => navigation.navigate('BatchDetail', { id: b.id })} accessibilityRole="button">
              <Card style={styles.row}>
                <View style={styles.rowTexts}>
                  <View style={styles.titleRow}>
                    <Text style={[styles.rowTitle, { color: c.text }]} numberOfLines={1}>
                      {med?.name ?? 'Unknown'} · {b.batchNo}
                    </Text>
                    {days < 0 ? (
                      <StatusPill status="error" label={`${Math.abs(days)}d overdue`} />
                    ) : days <= 30 ? (
                      <StatusPill status="error" label={`${days}d left`} />
                    ) : (
                      <StatusPill status="warning" label={`${days}d left`} />
                    )}
                  </View>
                  <Text style={[styles.rowSub, { color: c.textSecondary }]}>
                    Exp {formatDate(b.expiry)} · {b.quantity} units · {formatMoney(b.quantity * b.purchasePrice, 0)}
                  </Text>
                </View>
              </Card>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            icon="check-circle"
            title={tab === 'expired' ? 'No expired stock' : 'Nothing expiring soon'}
            message="Your shelves are clean. Keep following FEFO at POS."
          />
        }
        ListFooterComponent={
          <Text style={[styles.footerNote, { color: c.textSecondary }]}>
            {user?.role === 'admin' && rows.length > 0
              ? 'Open a batch to record disposal — every disposal is audit-logged.'
              : 'Expired batches are automatically blocked at POS.'}
          </Text>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  tabs: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  list: {
    padding: 16,
    paddingBottom: 32,
    gap: 10,
  },
  summary: {
    borderRadius: 13,
    padding: 13,
    marginBottom: 4,
  },
  summaryText: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  summarySub: {
    fontSize: 12,
    marginTop: 2,
    fontWeight: '600',
  },
  row: {
    padding: 13,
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
    fontWeight: '700',
    flexShrink: 1,
  },
  rowSub: {
    fontSize: 12,
    marginTop: 3,
  },
  footerNote: {
    fontSize: 12,
    textAlign: 'center',
    paddingVertical: 14,
    lineHeight: 17,
  },
});
