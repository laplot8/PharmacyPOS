import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { DataRow } from '../../components/DataRow';
import { StatusPill } from '../../components/StatusPill';
import { ProgressBar } from '../../components/ProgressBar';
import { SectionHeader } from '../../components/SectionHeader';
import { AppModal } from '../../components/AppModal';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Icon } from '../../components/Icon';
import { useAuth } from '../../auth/AuthContext';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';
import { daysUntil, formatDate, formatDateTime, formatMoney } from '../../utils/format';
import { StockTxType } from '../../types';
import { EmptyState } from '../../components/EmptyState';
import { useApi } from '../../api/hooks';
import { getBatch, getBatchTransactions, adjustStock, disposeBatch } from '../../api/batches.api';
import { getMedicine } from '../../api/medicines.api';
import { listSuppliers } from '../../api/suppliers.api';

type Nav = NativeStackNavigationProp<MainStackParamList>;

const TX_LABEL: Record<StockTxType, string> = {
  purchase: 'Purchase In',
  sale: 'Sale Out',
  adjustment: 'Adjustment',
  'sale-return': 'Sale Return',
  'purchase-return': 'Purchase Return',
  disposal: 'Disposal',
};

const TX_TONE: Record<StockTxType, 'success' | 'error' | 'warning' | 'info' | 'neutral'> = {
  purchase: 'success',
  sale: 'info',
  adjustment: 'warning',
  'sale-return': 'success',
  'purchase-return': 'warning',
  disposal: 'error',
};

async function loadBatchDetail(id: string) {
  const batch = await getBatch(id);
  const [medicine, transactions, suppliers] = await Promise.all([
    getMedicine(batch.medicineId),
    getBatchTransactions(id),
    batch.supplierId ? listSuppliers() : Promise.resolve([]),
  ]);
  const supplierName = batch.supplierId ? suppliers.find((s) => s.id === batch.supplierId)?.name : undefined;
  return { batch, medicine, transactions, supplierName };
}

export const BatchDetailScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<MainStackParamList, 'BatchDetail'>>();
  const { user } = useAuth();
  const toast = useToast();
  const isAdmin = user?.role === 'admin';

  const { data, loading, error, reload } = useApi(() => loadBatchDetail(route.params.id), [route.params.id]);

  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustMode, setAdjustMode] = useState<'add' | 'remove'>('add');
  const [adjustQty, setAdjustQty] = useState('');
  const [adjustReason, setAdjustReason] = useState('');
  const [adjustError, setAdjustError] = useState<string | undefined>();
  const [adjustSaving, setAdjustSaving] = useState(false);

  const [disposeOpen, setDisposeOpen] = useState(false);
  const [disposeQty, setDisposeQty] = useState('');
  const [disposeReason, setDisposeReason] = useState('');
  const [disposeError, setDisposeError] = useState<string | undefined>();
  const [disposeSaving, setDisposeSaving] = useState(false);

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
        <AppHeader title="Batch" onBack={() => navigation.goBack()} />
        <EmptyState
          icon="alert-circle"
          title={error ? "Couldn't load batch" : 'Batch not found'}
          message={error ?? undefined}
          onAction={error ? reload : () => navigation.goBack()}
          actionLabel={error ? 'Retry' : 'Go back'}
        />
      </View>
    );
  }

  const { batch, medicine, transactions, supplierName } = data;
  const days = daysUntil(batch.expiry);
  const level = medicine.minStockLevel > 0 ? Math.min(1, batch.quantity / (medicine.minStockLevel * 2)) : 0.5;

  const submitAdjust = async () => {
    const qty = Number(adjustQty);
    if (!qty || qty <= 0) {
      setAdjustError('Enter a valid quantity');
      return;
    }
    if (!adjustReason.trim()) {
      setAdjustError('Reason is required for adjustments');
      return;
    }
    setAdjustSaving(true);
    try {
      await adjustStock(batch.id, adjustMode === 'add' ? 'in' : 'out', qty, adjustReason.trim());
      toast.show('Stock adjusted');
      setAdjustOpen(false);
      setAdjustQty('');
      setAdjustReason('');
      setAdjustError(undefined);
      reload();
    } catch (e) {
      setAdjustError(e instanceof Error ? e.message : 'Could not adjust stock');
    } finally {
      setAdjustSaving(false);
    }
  };

  const submitDispose = async () => {
    const qty = Number(disposeQty);
    if (!qty || qty <= 0 || qty > batch.quantity) {
      setDisposeError('Enter a valid quantity to dispose');
      return;
    }
    if (!disposeReason.trim()) {
      setDisposeError('Disposal reason is required');
      return;
    }
    setDisposeSaving(true);
    try {
      await disposeBatch(batch.id, qty, disposeReason.trim());
      toast.show('Disposal recorded');
      setDisposeOpen(false);
      setDisposeQty('');
      setDisposeReason('');
      setDisposeError(undefined);
      reload();
    } catch (e) {
      setDisposeError(e instanceof Error ? e.message : 'Could not record disposal');
    } finally {
      setDisposeSaving(false);
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title={`Batch ${batch.batchNo}`} subtitle={medicine.name} onBack={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Card style={styles.card}>
          <SectionHeader title="Batch Info" />
          <DataRow label="Medicine" value={`${medicine.name} · ${medicine.strength}`} />
          <DataRow label="Batch Number" value={batch.batchNo} />
          <DataRow
            label="Expiry Date"
            value={formatDate(batch.expiry)}
            valueColor={days < 0 ? c.error : days <= 30 ? c.warningText : c.text}
          />
          <DataRow label="Supplier" value={supplierName ?? '—'} />
          <DataRow label="Purchase Price" value={formatMoney(batch.purchasePrice)} />
          <DataRow label="Received" value={formatDate(batch.receivedAt)} />
          <View style={styles.pillRow}>
            {days < 0 ? (
              <StatusPill status="error" label="Expired — sale blocked (FEFO)" />
            ) : days <= 30 ? (
              <StatusPill status="warning" label={`Expires in ${days} days`} />
            ) : (
              <StatusPill status="success" label={`Fresh — ${days} days left`} />
            )}
          </View>
        </Card>

        <Card style={styles.card}>
          <SectionHeader title="Stock Level" />
          <View style={styles.stockRow}>
            <Text style={[styles.stockValue, { color: c.text }]}>{batch.quantity}</Text>
            <Text style={[styles.stockUnit, { color: c.textSecondary }]}>units available</Text>
          </View>
          <View style={styles.progressWrap}>
            <ProgressBar value={level} />
          </View>
        </Card>

        {isAdmin ? (
          <View style={styles.actions}>
            <Button
              title="Adjust Stock"
              variant="outline"
              onPress={() => {
                setAdjustMode('add');
                setAdjustOpen(true);
              }}
            />
            {days <= 30 ? (
              <Button
                title="Dispose Expired Stock"
                onPress={() => setDisposeOpen(true)}
              />
            ) : null}
          </View>
        ) : null}

        <Card style={styles.card}>
          <SectionHeader title={`Transaction History (${transactions.length})`} />
          {transactions.length === 0 ? (
            <Text style={[styles.empty, { color: c.textSecondary }]}>No movements recorded yet.</Text>
          ) : (
            transactions.map((tx) => (
              <View key={tx.id} style={styles.txRow}>
                <View style={[styles.txIcon, { backgroundColor: tx.qty >= 0 ? c.successLight : c.errorLight }]}>
                  <Icon name={tx.qty >= 0 ? 'arrow-down' : 'arrow-up'} size={15} color={tx.qty >= 0 ? c.success : c.error} />
                </View>
                <View style={styles.txTexts}>
                  <View style={styles.txTitleRow}>
                    <Text style={[styles.txTitle, { color: c.text }]}>{TX_LABEL[tx.type]}</Text>
                    <StatusPill status={TX_TONE[tx.type]} label={`${tx.qty >= 0 ? '+' : ''}${tx.qty}`} withDot={false} />
                  </View>
                  <Text style={[styles.txSub, { color: c.textSecondary }]} numberOfLines={1}>
                    {formatDateTime(tx.at)} · by {tx.by}
                  </Text>
                  {tx.reason ? (
                    <Text style={[styles.txReason, { color: c.textSecondary }]} numberOfLines={1}>{tx.reason}</Text>
                  ) : null}
                </View>
              </View>
            ))
          )}
        </Card>
      </ScrollView>

      <AppModal visible={adjustOpen} onClose={() => setAdjustOpen(false)}>
        <Text style={[styles.modalTitle, { color: c.text }]}>Adjust Stock</Text>
        <Text style={[styles.modalSub, { color: c.textSecondary }]}>
          Batch {batch.batchNo} · {batch.quantity} units currently
        </Text>
        <View style={styles.modeRow}>
          {(['add', 'remove'] as const).map((m) => (
            <Pressable
              key={m}
              onPress={() => setAdjustMode(m)}
              style={[
                styles.modeBtn,
                {
                  borderColor: adjustMode === m ? c.primary : c.border,
                  backgroundColor: adjustMode === m ? c.primaryLight : c.surface,
                },
              ]}
              accessibilityRole="button"
            >
              <Icon
                name={m === 'add' ? 'plus' : 'minus'}
                size={16}
                color={adjustMode === m ? c.primary : c.textSecondary}
              />
              <Text style={[styles.modeText, { color: adjustMode === m ? c.primaryDark : c.textSecondary }]}>
                {m === 'add' ? 'Add Stock' : 'Remove Stock'}
              </Text>
            </Pressable>
          ))}
        </View>
        <Input
          label="Quantity"
          required
          value={adjustQty}
          onChangeText={(t) => setAdjustQty(t.replace(/[^0-9]/g, ''))}
          keyboardType="number-pad"
          placeholder="0"
        />
        <Input
          label="Reason"
          required
          value={adjustReason}
          onChangeText={setAdjustReason}
          placeholder="e.g. Stock count correction"
          error={adjustError}
        />
        <View style={styles.modalActions}>
          <Button title="Apply Adjustment" onPress={submitAdjust} loading={adjustSaving} />
          <Button title="Cancel" variant="ghost" onPress={() => setAdjustOpen(false)} disabled={adjustSaving} />
        </View>
      </AppModal>

      <AppModal visible={disposeOpen} onClose={() => setDisposeOpen(false)}>
        <Text style={[styles.modalTitle, { color: c.error }]}>Dispose Stock</Text>
        <Text style={[styles.modalSub, { color: c.textSecondary }]}>
          Disposed units are removed permanently and logged as a disposal transaction.
        </Text>
        <Input
          label="Quantity to Dispose"
          required
          value={disposeQty}
          onChangeText={(t) => setDisposeQty(t.replace(/[^0-9]/g, ''))}
          keyboardType="number-pad"
          placeholder={`Max ${batch.quantity}`}
        />
        <Input
          label="Reason"
          required
          value={disposeReason}
          onChangeText={setDisposeReason}
          placeholder="e.g. Expired — destroyed per policy"
          error={disposeError}
        />
        <View style={styles.modalActions}>
          <Button title="Record Disposal" onPress={submitDispose} loading={disposeSaving} />
          <Button title="Cancel" variant="ghost" onPress={() => setDisposeOpen(false)} disabled={disposeSaving} />
        </View>
      </AppModal>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  card: {
    padding: 16,
  },
  pillRow: {
    flexDirection: 'row',
    marginTop: 10,
  },
  stockRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  stockValue: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  stockUnit: {
    fontSize: 13,
  },
  progressWrap: {
    marginTop: 10,
  },
  actions: {
    gap: 10,
  },
  txRow: {
    flexDirection: 'row',
    gap: 11,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(226, 232, 240, 0.6)',
  },
  txIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txTexts: {
    flex: 1,
  },
  txTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  txTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  txSub: {
    fontSize: 11.5,
    marginTop: 2,
  },
  txReason: {
    fontSize: 11.5,
    marginTop: 2,
    fontStyle: 'italic',
  },
  empty: {
    fontSize: 13,
    paddingVertical: 10,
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
  modeRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  modeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderWidth: 1.5,
    borderRadius: 12,
    paddingVertical: 11,
  },
  modeText: {
    fontSize: 13,
    fontWeight: '700',
  },
  modalActions: {
    gap: 8,
  },
});
