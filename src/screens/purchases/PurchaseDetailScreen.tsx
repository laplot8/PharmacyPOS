import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { DataRow } from '../../components/DataRow';
import { StatusPill } from '../../components/StatusPill';
import { SectionHeader } from '../../components/SectionHeader';
import { Button } from '../../components/Button';
import { AppModal } from '../../components/AppModal';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';
import { formatDateTime, formatMoney } from '../../utils/format';
import { PurchaseStatus } from '../../types';
import { EmptyState } from '../../components/EmptyState';
import { useApi } from '../../api/hooks';
import { getPurchase, receivePurchase, cancelPurchase } from '../../api/purchases.api';
import { getSupplier } from '../../api/suppliers.api';

type Nav = NativeStackNavigationProp<MainStackParamList>;

const STATUS_TONE: Record<PurchaseStatus, 'success' | 'warning' | 'info' | 'error' | 'neutral'> = {
  received: 'success',
  ordered: 'warning',
  draft: 'neutral',
  cancelled: 'error',
};

async function loadPurchaseDetail(id: string) {
  const purchase = await getPurchase(id);
  const supplier = await getSupplier(purchase.supplierId).catch(() => undefined);
  return { purchase, supplier };
}

export const PurchaseDetailScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<MainStackParamList, 'PurchaseDetail'>>();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  const { data, loading, error, reload } = useApi(() => loadPurchaseDetail(route.params.id), [route.params.id]);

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
        <AppHeader title="Purchase" onBack={() => navigation.goBack()} />
        <EmptyState
          icon="alert-circle"
          title={error ? "Couldn't load purchase order" : 'Purchase order not found'}
          message={error ?? undefined}
          onAction={error ? reload : () => navigation.goBack()}
          actionLabel={error ? 'Retry' : 'Go back'}
        />
      </View>
    );
  }

  const { purchase, supplier } = data;
  const canReceive = purchase.status === 'draft';
  const canCancel = purchase.status === 'draft';

  const handleReceive = async () => {
    setBusy(true);
    try {
      await receivePurchase(purchase.id);
      toast.show('Stock received — batches created');
      reload();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Could not receive purchase', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    setBusy(true);
    try {
      await cancelPurchase(purchase.id);
      setCancelOpen(false);
      toast.show('Purchase order cancelled');
      navigation.goBack();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Could not cancel purchase', 'error');
      setBusy(false);
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader
        title={purchase.poNo}
        subtitle={purchase.supplierName}
        onBack={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Card style={styles.card}>
          <View style={styles.statusRow}>
            <StatusPill status={STATUS_TONE[purchase.status]} label={purchase.status.toUpperCase()} withDot={false} />
            <Text style={[styles.totalText, { color: c.primaryDark }]}>{formatMoney(purchase.total)}</Text>
          </View>
          <DataRow label="Supplier" value={purchase.supplierName} />
          <DataRow label="Created" value={`${formatDateTime(purchase.at)} by ${purchase.createdBy}`} />
          {purchase.receivedAt ? <DataRow label="Received" value={formatDateTime(purchase.receivedAt)} /> : null}
          {purchase.notes ? <DataRow label="Notes" value={purchase.notes} /> : null}
        </Card>

        <Card style={styles.card}>
          <SectionHeader title={`Items (${purchase.items.length})`} />
          {purchase.items.map((item, i) => (
            <View key={i} style={styles.itemRow}>
              <View style={styles.itemTexts}>
                <Text style={[styles.itemName, { color: c.text }]} numberOfLines={1}>
                  {item.name} · {item.batchNo}
                </Text>
                <Text style={[styles.itemSub, { color: c.textSecondary }]} numberOfLines={1}>
                  {item.qty} × {formatMoney(item.unitCost)} · Exp {item.expiry}
                </Text>
              </View>
              <Text style={[styles.itemTotal, { color: c.text }]}>{formatMoney(item.qty * item.unitCost, 0)}</Text>
            </View>
          ))}
          <View style={styles.totals}>
            <DataRow label="Subtotal" value={formatMoney(purchase.subtotal)} />
            {purchase.discount > 0 ? <DataRow label="Discount" value={`- ${formatMoney(purchase.discount)}`} valueColor={c.error} /> : null}
            {purchase.tax > 0 ? <DataRow label="Tax" value={formatMoney(purchase.tax)} /> : null}
            <DataRow label="Total" value={formatMoney(purchase.total)} valueColor={c.primaryDark} valueWeight="800" />
          </View>
        </Card>

        {supplier ? (
          <Card style={styles.card}>
            <SectionHeader title="Supplier Contact" />
            <DataRow label="Contact Person" value={supplier.contactPerson} />
            <DataRow label="Phone" value={supplier.phone} />
            <DataRow label="Outstanding Balance" value={formatMoney(supplier.outstanding)} valueColor={supplier.outstanding > 0 ? c.error : c.success} />
          </Card>
        ) : null}

        {(canReceive || canCancel || purchase.status === 'received') ? (
          <View style={styles.actions}>
            {canReceive ? (
              <Button title="Receive Stock" onPress={handleReceive} loading={busy} />
            ) : null}
            {purchase.status === 'received' ? (
              <Button
                title="Record Purchase Return"
                variant="outline"
                onPress={() => navigation.navigate('PurchaseReturn', { purchaseId: purchase.id })}
              />
            ) : null}
            {canCancel ? (
              <Button title="Cancel Order" variant="ghost" onPress={() => setCancelOpen(true)} disabled={busy} />
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      <AppModal visible={cancelOpen} onClose={() => setCancelOpen(false)}>
        <Text style={[styles.modalTitle, { color: c.text }]}>Cancel Purchase Order?</Text>
        <Text style={[styles.modalMessage, { color: c.textSecondary }]}>
          {purchase.poNo} will be marked cancelled and can no longer be received. This action is
          logged in the audit trail.
        </Text>
        <View style={styles.modalActions}>
          <Button title="Cancel Order" onPress={handleCancel} loading={busy} />
          <Button title="Keep Order" variant="ghost" onPress={() => setCancelOpen(false)} disabled={busy} />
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
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  totalText: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(226, 232, 240, 0.6)',
  },
  itemTexts: {
    flex: 1,
  },
  itemName: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  itemSub: {
    fontSize: 11.5,
    marginTop: 2,
  },
  itemTotal: {
    fontSize: 13,
    fontWeight: '700',
  },
  totals: {
    marginTop: 6,
  },
  actions: {
    gap: 10,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  modalMessage: {
    fontSize: 13.5,
    lineHeight: 20,
    marginTop: 6,
    marginBottom: 18,
  },
  modalActions: {
    gap: 8,
  },
});
