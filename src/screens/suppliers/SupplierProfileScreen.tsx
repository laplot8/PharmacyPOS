import React, { useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, TextInputInstance, View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { DataRow } from '../../components/DataRow';
import { StatusPill } from '../../components/StatusPill';
import { SegmentedTabs } from '../../components/SegmentedTabs';
import { SectionHeader } from '../../components/SectionHeader';
import { AppModal } from '../../components/AppModal';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { Chip } from '../../components/Chip';
import { EmptyState } from '../../components/EmptyState';
import { useAuth } from '../../auth/AuthContext';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';
import { formatDate, formatDateTime, formatMoney, timeAgo } from '../../utils/format';
import { useApi } from '../../api/hooks';
import { getSupplier, listSupplierPayments, recordSupplierPayment } from '../../api/suppliers.api';
import { listPurchases, listPurchaseReturns } from '../../api/purchases.api';
import { createIdempotencyKey } from '../../api/client';

type Nav = NativeStackNavigationProp<MainStackParamList>;
type Tab = 'overview' | 'purchases' | 'payments' | 'returns';

async function loadSupplierProfile(id: string) {
  const [supplier, purchases, payments, allReturns] = await Promise.all([
    getSupplier(id),
    listPurchases({ supplierId: id }),
    listSupplierPayments(id),
    listPurchaseReturns(),
  ]);
  const returns = allReturns.filter((r) => r.supplierId === id);
  return { supplier, purchases, payments, returns };
}

export const SupplierProfileScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<MainStackParamList, 'SupplierProfile'>>();
  const { user } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('overview');
  const [payOpen, setPayOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<'cash' | 'bank' | 'wallet'>('cash');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const referenceRef = useRef<TextInputInstance>(null);
  const noteRef = useRef<TextInputInstance>(null);
  const paymentKeyRef = useRef(createIdempotencyKey('supplier-payment'));

  const { data, loading, error: loadError, reload } = useApi(() => loadSupplierProfile(route.params.id), [route.params.id]);

  if (loading && !data) {
    return (
      <View style={[styles.flex, styles.center, { backgroundColor: c.background }]}>
        <ActivityIndicator color={c.primary} />
      </View>
    );
  }

  if (!data || loadError) {
    return (
      <View style={[styles.flex, { backgroundColor: c.background }]}>
        <AppHeader title="Supplier" onBack={() => navigation.goBack()} />
        <EmptyState
          icon="alert-circle"
          title={loadError ? "Couldn't load supplier" : 'Supplier not found'}
          message={loadError ?? undefined}
          onAction={loadError ? reload : () => navigation.goBack()}
          actionLabel={loadError ? 'Retry' : 'Go back'}
        />
      </View>
    );
  }

  const { supplier, purchases: supplierPurchases, payments, returns } = data;
  const totalPurchased = supplierPurchases
    .filter((p) => p.status === 'received')
    .reduce((s, p) => s + p.total, 0);

  const openPayment = () => {
    paymentKeyRef.current = createIdempotencyKey('supplier-payment');
    setError(undefined);
    setPayOpen(true);
  };

  const submitPayment = async () => {
    if (saving) return;
    const amt = Number(amount);
    if (!amt || amt <= 0) {
      setError('Enter a valid amount');
      return;
    }
    if (amt > supplier.outstanding) {
      setError('Amount exceeds the outstanding balance');
      return;
    }
    setSaving(true);
    try {
      await recordSupplierPayment(
        supplier.id,
        {
          amount: amt,
          method,
          reference: reference.trim() || undefined,
          notes: note.trim() || undefined,
        },
        paymentKeyRef.current,
      );
      toast.show('Payment recorded');
      setPayOpen(false);
      setAmount('');
      setReference('');
      setNote('');
      setError(undefined);
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not record payment');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader
        title={supplier.name}
        subtitle={supplier.outstanding > 0 ? `Outstanding ${formatMoney(supplier.outstanding)}` : 'No outstanding balance'}
        onBack={() => navigation.goBack()}
        actions={
          <Pressable
            style={[styles.editBtn, { borderColor: c.border }]}
            onPress={() => navigation.navigate('SupplierForm', { id: supplier.id })}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityLabel="Edit supplier"
          >
            <Icon name="edit" size={17} color={c.primary} />
          </Pressable>
        }
      />

      <View style={styles.tabsWrap}>
        <SegmentedTabs
          tabs={[
            { key: 'overview', label: 'Overview' },
            { key: 'purchases', label: 'Purchases', count: supplierPurchases.length },
            { key: 'payments', label: 'Payments', count: payments.length },
            { key: 'returns', label: 'Returns', count: returns.length },
          ]}
          active={tab}
          onChange={(k) => setTab(k as Tab)}
        />
      </View>

      {tab === 'overview' ? (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Card style={styles.card}>
            <SectionHeader title="Contact" />
            <DataRow label="Contact Person" value={supplier.contactPerson} />
            <DataRow label="Phone" value={supplier.phone} />
            <DataRow label="Email" value={supplier.email ?? '—'} />
            <DataRow label="Address" value={supplier.address ?? '—'} />
            <DataRow label="Since" value={formatDate(supplier.createdAt)} />
          </Card>
          <Card style={styles.card}>
            <SectionHeader title="Business Summary" />
            <View style={styles.statsRow}>
              <View style={[styles.stat, { backgroundColor: c.surfaceAlt }]}>
                <Text style={[styles.statValue, { color: c.text }]}>{supplierPurchases.length}</Text>
                <Text style={[styles.statLabel, { color: c.textSecondary }]}>Orders</Text>
              </View>
              <View style={[styles.stat, { backgroundColor: c.surfaceAlt }]}>
                <Text style={[styles.statValue, { color: c.text }]}>{formatMoney(totalPurchased, 0)}</Text>
                <Text style={[styles.statLabel, { color: c.textSecondary }]}>Purchased</Text>
              </View>
              <View style={[styles.stat, { backgroundColor: supplier.outstanding > 0 ? c.errorLight : c.successLight }]}>
                <Text style={[styles.statValue, { color: supplier.outstanding > 0 ? c.error : c.success }]}>
                  {formatMoney(supplier.outstanding, 0)}
                </Text>
                <Text style={[styles.statLabel, { color: c.textSecondary }]}>Payable</Text>
              </View>
            </View>
          </Card>
          {user?.role === 'admin' && supplier.outstanding > 0 ? (
            <Button title="Record Payment" onPress={openPayment} />
          ) : null}
        </ScrollView>
      ) : null}

      {tab === 'purchases' ? (
        <FlatList
          data={supplierPurchases}
          keyExtractor={(p) => p.id}
          contentContainerStyle={styles.list}
          renderItem={({ item: p }) => (
            <Pressable onPress={() => navigation.navigate('PurchaseDetail', { id: p.id })} accessibilityRole="button">
              <Card style={styles.listRow}>
                <View style={styles.listTexts}>
                  <Text style={[styles.listTitle, { color: c.text }]}>{p.poNo}</Text>
                  <Text style={[styles.listSub, { color: c.textSecondary }]}>
                    {p.items.length} items · {formatDate(p.at)}
                  </Text>
                </View>
                <View style={styles.listRight}>
                  <Text style={[styles.listTotal, { color: c.text }]}>{formatMoney(p.total, 0)}</Text>
                  <StatusPill
                    status={p.status === 'received' ? 'success' : p.status === 'cancelled' ? 'error' : 'warning'}
                    label={p.status}
                  />
                </View>
              </Card>
            </Pressable>
          )}
          ListEmptyComponent={<EmptyState icon="truck" title="No purchases yet" />}
        />
      ) : null}

      {tab === 'payments' ? (
        <FlatList
          data={payments}
          keyExtractor={(p) => p.id}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            user?.role === 'admin' && supplier.outstanding > 0 ? (
              <Button title="Record Payment" variant="outline" onPress={openPayment} style={styles.listHeaderBtn} />
            ) : undefined
          }
          renderItem={({ item: p }) => (
            <Card style={styles.listRow}>
              <View style={[styles.payIcon, { backgroundColor: c.successLight }]}>
                <Icon name={p.method === 'cash' ? 'cash' : p.method === 'bank' ? 'bank' : 'wallet'} size={17} color={c.success} />
              </View>
              <View style={styles.listTexts}>
                <Text style={[styles.listTitle, { color: c.text }]}>{formatMoney(p.amount)}</Text>
                <Text style={[styles.listSub, { color: c.textSecondary }]} numberOfLines={1}>
                  {p.method.toUpperCase()}{p.reference ? ` · ${p.reference}` : ''}{p.note ? ` · ${p.note}` : ''}
                </Text>
                <Text style={[styles.listMeta, { color: c.textDisabled }]}>
                  {formatDateTime(p.at)} · by {p.by}
                </Text>
              </View>
            </Card>
          )}
          ListEmptyComponent={<EmptyState icon="wallet" title="No payments yet" message="Record a payment to settle the balance." />}
        />
      ) : null}

      {tab === 'returns' ? (
        <FlatList
          data={returns}
          keyExtractor={(r) => r.id}
          contentContainerStyle={styles.list}
          renderItem={({ item: r }) => (
            <Card style={styles.listRow}>
              <View style={styles.listTexts}>
                <View style={styles.returnTitleRow}>
                  <Text style={[styles.listTitle, { color: c.text }]}>{r.returnNo}</Text>
                  <StatusPill status={r.status === 'approved' ? 'success' : r.status === 'pending' ? 'warning' : 'error'} label={r.status} />
                </View>
                <Text style={[styles.listSub, { color: c.textSecondary }]} numberOfLines={1}>
                  {r.poNo} · {r.items.reduce((s, i) => s + i.qty, 0)} units · {formatMoney(r.amount)}
                </Text>
                <Text style={[styles.listMeta, { color: c.textDisabled }]} numberOfLines={1}>
                  {timeAgo(r.at)} · {r.reason}
                </Text>
              </View>
            </Card>
          )}
          ListEmptyComponent={<EmptyState icon="undo" title="No returns for this supplier" />}
        />
      ) : null}

      <AppModal visible={payOpen} onClose={() => setPayOpen(false)}>
        <Text style={[styles.modalTitle, { color: c.text }]}>Record Supplier Payment</Text>
        <Text style={[styles.modalSub, { color: c.textSecondary }]}>
          Outstanding: {formatMoney(supplier.outstanding)}
        </Text>
        <Input
          label="Amount"
          required
          value={amount}
          onChangeText={(t) => setAmount(t.replace(/[^0-9.]/g, ''))}
          keyboardType="decimal-pad"
          placeholder="0.00"
          error={error}
          returnKeyType="next"
          onSubmitEditing={() => referenceRef.current?.focus()}
        />
        <Text style={[styles.fieldLabel, { color: c.text }]}>Payment Method</Text>
        <View style={styles.chips}>
          {(['cash', 'bank', 'wallet'] as const).map((m) => (
            <Chip key={m} label={m === 'cash' ? 'Cash' : m === 'bank' ? 'Bank' : 'Wallet'} selected={method === m} onPress={() => setMethod(m)} />
          ))}
        </View>
        <View style={styles.gap} />
        <Input
          ref={referenceRef}
          label="Reference"
          value={reference}
          onChangeText={setReference}
          placeholder="Cheque / IBFT / TT no."
          returnKeyType="next"
          onSubmitEditing={() => noteRef.current?.focus()}
        />
        <Input
          ref={noteRef}
          label="Note"
          value={note}
          onChangeText={setNote}
          placeholder="Optional note"
          returnKeyType="done"
          onSubmitEditing={submitPayment}
        />
        <View style={styles.modalActions}>
          <Button title="Save Payment" onPress={submitPayment} loading={saving} />
          <Button title="Cancel" variant="ghost" onPress={() => setPayOpen(false)} disabled={saving} />
        </View>
      </AppModal>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  editBtn: {
    width: 38,
    height: 38,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
    fontSize: 14.5,
    fontWeight: '800',
    textAlign: 'center',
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
  listHeaderBtn: {
    marginBottom: 2,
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
  listMeta: {
    fontSize: 11,
    marginTop: 3,
  },
  listRight: {
    alignItems: 'flex-end',
    gap: 5,
  },
  listTotal: {
    fontSize: 14,
    fontWeight: '800',
  },
  returnTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  payIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  modalSub: {
    fontSize: 12.5,
    marginTop: 4,
    marginBottom: 14,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
    marginLeft: 2,
  },
  chips: {
    flexDirection: 'row',
    gap: 8,
  },
  gap: {
    height: 12,
  },
  modalActions: {
    gap: 8,
    marginTop: 6,
  },
});
