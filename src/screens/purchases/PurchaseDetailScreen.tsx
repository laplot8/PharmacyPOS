import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { DataRow } from '../../components/DataRow';
import { StatusPill } from '../../components/StatusPill';
import { SectionHeader } from '../../components/SectionHeader';
import { Button } from '../../components/Button';
import { useAuth } from '../../auth/AuthContext';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';
import { cancelPurchase, purchaseById, receivePurchase, supplierById } from '../../data/store';
import { formatDateTime, formatMoney } from '../../utils/format';
import { PurchaseStatus } from '../../types';
import { EmptyState } from '../../components/EmptyState';

type Nav = NativeStackNavigationProp<MainStackParamList>;

const STATUS_TONE: Record<PurchaseStatus, 'success' | 'warning' | 'info' | 'error' | 'neutral'> = {
  received: 'success',
  ordered: 'warning',
  draft: 'neutral',
  cancelled: 'error',
};

export const PurchaseDetailScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<MainStackParamList, 'PurchaseDetail'>>();
  const { user } = useAuth();
  const toast = useToast();
  const purchase = purchaseById(route.params.id);

  const supplier = useMemo(
    () => (purchase ? supplierById(purchase.supplierId) : undefined),
    [purchase],
  );

  if (!purchase) {
    return (
      <View style={[styles.flex, { backgroundColor: c.background }]}>
        <AppHeader title="Purchase" onBack={() => navigation.goBack()} />
        <EmptyState icon="alert-circle" title="Purchase order not found" onAction={() => navigation.goBack()} actionLabel="Go back" />
      </View>
    );
  }

  const canReceive = purchase.status === 'draft' || purchase.status === 'ordered';
  const canCancel = purchase.status === 'draft' || purchase.status === 'ordered';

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
              <Button
                title="Receive Stock"
                onPress={() => {
                  receivePurchase(purchase.id, user?.name ?? 'You');
                  toast.show('Stock received — batches created');
                  navigation.replace('PurchaseDetail', { id: purchase.id });
                }}
              />
            ) : null}
            {purchase.status === 'received' ? (
              <Button
                title="Record Purchase Return"
                variant="outline"
                onPress={() => navigation.navigate('PurchaseReturn', { purchaseId: purchase.id })}
              />
            ) : null}
            {canCancel ? (
              <Button
                title="Cancel Order"
                variant="ghost"
                onPress={() => {
                  cancelPurchase(purchase.id, user?.name ?? 'You');
                  toast.show('Purchase order cancelled');
                  navigation.goBack();
                }}
              />
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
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
});
