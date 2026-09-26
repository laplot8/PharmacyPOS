import React, { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { Chip } from '../../components/Chip';
import { SectionHeader } from '../../components/SectionHeader';
import { SelectModal } from '../../components/SelectModal';
import { EmptyState } from '../../components/EmptyState';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';
import { formatDateTime, formatMoney } from '../../utils/format';
import { useApiOnce } from '../../api/hooks';
import { createPurchaseReturn, listPurchaseReturns, listPurchases } from '../../api/purchases.api';
import { createIdempotencyKey } from '../../api/client';

type Nav = NativeStackNavigationProp<MainStackParamList>;

const REASONS = ['Damaged in delivery', 'Near-expiry batch supplied', 'Wrong item shipped', 'Quality complaint'];

async function loadReturnData() {
  const [purchases, returns] = await Promise.all([listPurchases({ status: 'received' }), listPurchaseReturns()]);
  return { purchases, returns };
}

export const PurchaseReturnScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<MainStackParamList, 'PurchaseReturn'>>();
  const toast = useToast();

  const { data, loading, error, reload } = useApiOnce(loadReturnData);

  const [pickerOpen, setPickerOpen] = useState(!route.params?.purchaseId);
  const [purchaseId, setPurchaseId] = useState(route.params?.purchaseId ?? '');
  const [selected, setSelected] = useState<Record<number, number>>({});
  const [reason, setReason] = useState(REASONS[0]);
  const [submitting, setSubmitting] = useState(false);
  const returnKeyRef = useRef(createIdempotencyKey('purchase-return'));

  const priorByBatch = React.useMemo(() => {
    const map = new Map<string, { qty: number; refund: number }>();
    const returns = data?.returns;
    if (!returns) return map;
    for (const previous of returns) {
      if (previous.purchaseId !== purchaseId) continue;
      for (const item of previous.items) {
        if (!item.batchId) continue;
        const current = map.get(item.batchId) ?? { qty: 0, refund: 0 };
        current.qty += item.qty;
        current.refund += item.refundAmount ?? item.qty * item.unitCost;
        map.set(item.batchId, current);
      }
    }
    return map;
  }, [purchaseId, data?.returns]);

  if (loading || !data) {
    return (
      <View style={[styles.flex, styles.center, { backgroundColor: c.background }]}>
        <ActivityIndicator color={c.primary} />
      </View>
    );
  }
  if (error) {
    return (
      <View style={[styles.flex, { backgroundColor: c.background }]}>
        <AppHeader title="Purchase Return" onBack={() => navigation.goBack()} />
        <EmptyState icon="alert-circle" title="Couldn't load form" message={error} actionLabel="Retry" onAction={reload} />
      </View>
    );
  }

  const { purchases } = data;
  const purchase = purchases.find((p) => p.id === purchaseId);

  const selectedItems = purchase
    ? purchase.items
        .map((item, idx) => {
          const prior = item.batchId ? priorByBatch.get(item.batchId) ?? { qty: 0, refund: 0 } : { qty: 0, refund: 0 };
          const remaining = item.batchId ? Math.max(0, item.qty - prior.qty) : 0;
          const qty = Math.min(remaining, selected[idx] ?? 0);
          const originalRefundable = item.lineTotal ?? item.unitCost * item.qty - (item.discount ?? 0);
          const refundAmount =
            qty === remaining
              ? Math.max(0, originalRefundable - prior.refund)
              : (originalRefundable * qty) / item.qty;
          return { item, qty, idx, remaining, refundAmount };
        })
        .filter((x) => x.qty > 0)
    : [];
  const returnAmount = selectedItems.reduce((s, x) => s + x.refundAmount, 0);

  const submit = async () => {
    if (!purchase || submitting) return;
    if (selectedItems.length === 0) {
      toast.show('Select at least one item to return', 'error');
      return;
    }
    const items = selectedItems.map((x) => ({
      medicineId: x.item.medicineId,
      batchId: x.item.batchId ?? '',
      quantity: x.qty,
    }));
    if (items.some((i) => !i.batchId)) {
      toast.show('Could not match one or more items to their received batch', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await createPurchaseReturn({ purchaseId: purchase.id, items, reason }, returnKeyRef.current);
      toast.show(`Purchase return submitted — ${formatMoney(returnAmount)} against ${purchase.poNo}`);
      navigation.replace('Returns');
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Could not submit return', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title="Purchase Return" subtitle="Return stock to the supplier" onBack={() => navigation.goBack()} />

      <View style={styles.controls}>
        <Pressable onPress={() => setPickerOpen(true)} accessibilityRole="button">
          <View style={[styles.poBtn, { borderColor: c.border, backgroundColor: c.surface }]}>
            <Icon name="truck" size={18} color={c.primary} />
            <Text style={[styles.poText, { color: purchase ? c.text : c.textSecondary }]} numberOfLines={1}>
              {purchase ? `${purchase.poNo} · ${purchase.supplierName}` : 'Select the received purchase order'}
            </Text>
            <Icon name="chevron-down" size={17} color={c.textSecondary} />
          </View>
        </Pressable>
      </View>

      {purchase ? (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Card style={styles.card}>
            <SectionHeader title="Items received on this PO" />
            {purchase.items.map((item, idx) => {
              const returnedQty = item.batchId ? priorByBatch.get(item.batchId)?.qty ?? 0 : 0;
              const remaining = item.batchId ? Math.max(0, item.qty - returnedQty) : 0;
              const qty = Math.min(remaining, selected[idx] ?? 0);
              return (
                <View key={`${item.medicineId}-${idx}`} style={styles.itemRow}>
                  <View style={styles.itemTexts}>
                    <Text style={[styles.itemName, { color: c.text }]} numberOfLines={1}>
                      {item.name} · {item.batchNo}
                    </Text>
                    <Text style={[styles.itemSub, { color: c.textSecondary }]} numberOfLines={1}>
                      Received {item.qty} × {formatMoney(item.unitCost)} · Exp {item.expiry}{returnedQty > 0 ? ` · ${remaining} remaining` : ''}
                    </Text>
                  </View>
                  <View style={[styles.qtyStepper, { borderColor: c.border }]}>
                    <Pressable
                      onPress={() => setSelected((prev) => ({ ...prev, [idx]: Math.max(0, (prev[idx] ?? 0) - 1) }))}
                      style={styles.qtyBtn}
                      hitSlop={7}
                      accessibilityRole="button"
                      accessibilityLabel="Decrease"
                    >
                      <Icon name="minus" size={15} color={c.text} />
                    </Pressable>
                    <Text style={[styles.qtyValue, { color: c.text }]}>{qty}</Text>
                    <Pressable
                      onPress={() => setSelected((prev) => ({ ...prev, [idx]: Math.min(remaining, (prev[idx] ?? 0) + 1) }))}
                      style={styles.qtyBtn}
                      hitSlop={7}
                      accessibilityRole="button"
                      accessibilityLabel="Increase"
                    >
                      <Icon name="plus" size={15} color={c.text} />
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </Card>

          <Card style={styles.card}>
            <SectionHeader title="Reason" />
            <View style={styles.chips}>
              {REASONS.map((r) => (
                <Chip key={r} label={r} selected={reason === r} onPress={() => setReason(r)} />
              ))}
            </View>
            <View style={styles.totalRow}>
              <Text style={[styles.totalLabel, { color: c.textSecondary }]}>Credit Expected</Text>
              <Text style={[styles.creditValue, { color: c.primaryDark }]}>{formatMoney(returnAmount)}</Text>
            </View>
            <Text style={[styles.note, { color: c.textSecondary }]}>
              Submitting immediately restocks the return out and reduces the supplier's outstanding balance.
            </Text>
          </Card>

          <Button title="Submit Purchase Return" onPress={submit} loading={submitting} />
        </ScrollView>
      ) : (
        <View style={styles.placeholder}>
          <Text style={[styles.placeholderText, { color: c.textSecondary }]}>
            Pick a received purchase order to return items against.
          </Text>
        </View>
      )}

      <SelectModal
        visible={pickerOpen}
        title="Purchase Order"
        options={purchases.map((p) => ({
          id: p.id,
          label: p.poNo,
          sub: `${p.supplierName} · ${formatDateTime(p.at)}`,
          meta: formatMoney(p.total, 0),
        }))}
        selectedId={purchaseId}
        onSelect={(id) => {
          setPurchaseId(id);
          setSelected({});
          returnKeyRef.current = createIdempotencyKey('purchase-return');
        }}
        onClose={() => setPickerOpen(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  controls: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  poBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderRadius: 13,
    padding: 12,
  },
  poText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
  },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  card: {
    padding: 16,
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
  qtyStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 10,
  },
  qtyBtn: {
    width: 30,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyValue: {
    fontSize: 13.5,
    fontWeight: '800',
    minWidth: 26,
    textAlign: 'center',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  totalLabel: {
    fontSize: 13.5,
  },
  creditValue: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  note: {
    fontSize: 12,
    lineHeight: 17,
  },
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  placeholderText: {
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 19,
  },
});
