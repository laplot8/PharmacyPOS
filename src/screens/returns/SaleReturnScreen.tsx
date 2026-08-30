import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { SectionHeader } from '../../components/SectionHeader';
import { SelectModal } from '../../components/SelectModal';
import { Checkbox } from '../../components/Checkbox';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';
import { formatDateTime, formatMoney } from '../../utils/format';
import { useApiOnce } from '../../api/hooks';
import { listSales, getSale, createSaleReturn } from '../../api/sales.api';
import { Sale } from '../../types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

const REASONS = ['Wrong item purchased', 'Damaged / expired product', 'Adverse reaction', 'Customer changed mind'];

export const SaleReturnScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<MainStackParamList, 'SaleReturn'>>();
  const toast = useToast();

  const { data: saleList } = useApiOnce(async () => (await listSales({ limit: 200 })).items);

  const [pickerOpen, setPickerOpen] = useState(!route.params?.saleId);
  const [saleId, setSaleId] = useState(route.params?.saleId ?? '');
  const [sale, setSale] = useState<Sale | null>(null);
  const [loadingSale, setLoadingSale] = useState(false);
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [reason, setReason] = useState(REASONS[0]);
  const [restock, setRestock] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  React.useEffect(() => {
    if (!saleId) {
      setSale(null);
      return;
    }
    setLoadingSale(true);
    getSale(saleId)
      .then(setSale)
      .catch(() => setSale(null))
      .finally(() => setLoadingSale(false));
  }, [saleId]);

  // Key by batchId (not medicineId) — a sale can have two lines for the same medicine from
  // different batches, and the backend return API needs the exact batch to restock into.
  const selectedItems = sale
    ? sale.items
        .filter((i) => (selected[i.batchId] ?? 0) > 0)
        .map((i) => ({ medicineId: i.medicineId, batchId: i.batchId, name: i.name, qty: selected[i.batchId], unitPrice: i.unitPrice }))
    : [];
  const returnAmount = selectedItems.reduce((s, i) => s + i.qty * i.unitPrice, 0);

  const submit = async () => {
    if (!sale) return;
    if (selectedItems.length === 0) {
      toast.show('Select at least one item to return', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await createSaleReturn({
        saleId: sale.id,
        items: selectedItems.map((i) => ({ medicineId: i.medicineId, batchId: i.batchId, quantity: i.qty, restock })),
        reason,
      });
      toast.show(`Return recorded — ${formatMoney(returnAmount)} refund due`);
      navigation.replace('Returns');
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Could not submit return', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title="Sale Return" subtitle="Refund items from an invoice" onBack={() => navigation.goBack()} />

      <View style={styles.controls}>
        <Pressable onPress={() => setPickerOpen(true)} accessibilityRole="button">
          <View style={[styles.invoiceBtn, { borderColor: c.border, backgroundColor: c.surface }]}>
            <Icon name="receipt" size={18} color={c.primary} />
            <Text style={[styles.invoiceText, { color: sale ? c.text : c.textSecondary }]} numberOfLines={1}>
              {sale ? `${sale.invoiceNo} · ${sale.customerName ?? 'Walk-in'} · ${formatDateTime(sale.at)}` : 'Select the invoice to return from'}
            </Text>
            <Icon name="chevron-down" size={17} color={c.textSecondary} />
          </View>
        </Pressable>
      </View>

      {loadingSale ? (
        <ActivityIndicator color={c.primary} style={styles.loading} />
      ) : sale ? (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Card style={styles.card}>
            <SectionHeader title="Items on this invoice" />
            {sale.items.map((item) => {
              const qty = selected[item.batchId] ?? 0;
              return (
                <View key={item.batchId} style={styles.itemRow}>
                  <View style={styles.itemTexts}>
                    <Text style={[styles.itemName, { color: c.text }]} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={[styles.itemSub, { color: c.textSecondary }]} numberOfLines={1}>
                      Sold {item.qty} × {formatMoney(item.unitPrice)}
                    </Text>
                  </View>
                  <View style={[styles.qtyStepper, { borderColor: c.border }]}>
                    <Pressable
                      onPress={() =>
                        setSelected((prev) => ({
                          ...prev,
                          [item.batchId]: Math.max(0, (prev[item.batchId] ?? 0) - 1),
                        }))
                      }
                      style={styles.qtyBtn}
                      accessibilityRole="button"
                      accessibilityLabel="Decrease return quantity"
                    >
                      <Icon name="minus" size={15} color={c.text} />
                    </Pressable>
                    <Text style={[styles.qtyValue, { color: c.text }]}>{qty}</Text>
                    <Pressable
                      onPress={() =>
                        setSelected((prev) => ({
                          ...prev,
                          [item.batchId]: Math.min(item.qty, (prev[item.batchId] ?? 0) + 1),
                        }))
                      }
                      style={styles.qtyBtn}
                      accessibilityRole="button"
                      accessibilityLabel="Increase return quantity"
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
                <Pressable
                  key={r}
                  onPress={() => setReason(r)}
                  style={[styles.reasonChip, { borderColor: reason === r ? c.primary : c.border, backgroundColor: reason === r ? c.primaryLight : c.surface }]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: reason === r }}
                >
                  <Text style={[styles.reasonText, { color: reason === r ? c.primaryDark : c.textSecondary }]}>{r}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.restockRow}>
              <Checkbox checked={restock} onPress={() => setRestock((v) => !v)} label="Return items to stock (if resaleable)" />
            </View>
          </Card>

          <Card style={styles.card}>
            <SectionHeader title="Refund Summary" />
            <View style={styles.totalRow}>
              <Text style={[styles.totalLabel, { color: c.textSecondary }]}>Items</Text>
              <Text style={[styles.totalValue, { color: c.text }]}>{selectedItems.length}</Text>
            </View>
            <View style={styles.totalRow}>
              <Text style={[styles.totalLabel, { color: c.textSecondary }]}>Refund Amount</Text>
              <Text style={[styles.refundValue, { color: c.primaryDark }]}>{formatMoney(returnAmount)}</Text>
            </View>
          </Card>

          <Button title="Submit Return & Approve Refund" onPress={submit} loading={submitting} />
        </ScrollView>
      ) : (
        <View style={styles.placeholder}>
          <Text style={[styles.placeholderText, { color: c.textSecondary }]}>
            Pick an invoice above to start the return.
          </Text>
        </View>
      )}

      <SelectModal
        visible={pickerOpen}
        title="Invoice"
        options={(saleList ?? []).map((s) => ({
          id: s.id,
          label: s.invoiceNo,
          sub: `${s.customerName ?? 'Walk-in'} · ${s.items.length} items`,
          meta: formatMoney(s.total),
        }))}
        selectedId={saleId}
        onSelect={(id) => {
          setSaleId(id);
          setSelected({});
        }}
        onClose={() => setPickerOpen(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  loading: {
    marginTop: 24,
  },
  controls: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  invoiceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderRadius: 13,
    padding: 12,
  },
  invoiceText: {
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
  },
  reasonChip: {
    borderWidth: 1.5,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  reasonText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  restockRow: {
    marginTop: 14,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  totalLabel: {
    fontSize: 13.5,
  },
  totalValue: {
    fontSize: 14,
    fontWeight: '700',
  },
  refundValue: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.3,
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
