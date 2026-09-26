import React, { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputInstance, View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { SelectField } from '../../components/SelectField';
import { SelectModal } from '../../components/SelectModal';
import { AppModal } from '../../components/AppModal';
import { Input } from '../../components/Input';
import { EmptyState } from '../../components/EmptyState';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';
import { Medicine, Supplier } from '../../types';
import { formatMoney } from '../../utils/format';
import { useApiOnce } from '../../api/hooks';
import { listMedicines } from '../../api/medicines.api';
import { listSuppliers } from '../../api/suppliers.api';
import { getLowStock } from '../../api/inventory.api';
import { createPurchase, CreatePurchaseItemInput } from '../../api/purchases.api';
import { createIdempotencyKey } from '../../api/client';

type Nav = NativeStackNavigationProp<MainStackParamList>;

interface ItemDraft {
  medicineId: string;
  name: string;
  batchNo: string;
  qty: string;
  unitCost: string;
  expiry: string;
  taxRate: number;
  salePrice: number;
}

async function loadPurchaseFormData(fromLowStock: boolean) {
  const [{ items: medicines }, suppliers, lowStock] = await Promise.all([
    listMedicines({ isActive: true, limit: 500 }),
    listSuppliers(),
    fromLowStock ? getLowStock() : Promise.resolve([]),
  ]);
  return { medicines, suppliers, lowStock };
}

export const NewPurchaseScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<MainStackParamList, 'NewPurchase'>>();
  const fromLowStock = Boolean(route.params?.fromLowStock);
  const { data, loading, error, reload } = useApiOnce(() => loadPurchaseFormData(fromLowStock), [fromLowStock]);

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
        <AppHeader title="New Purchase Order" onBack={() => navigation.goBack()} />
        <EmptyState icon="alert-circle" title="Couldn't load form" message={error} actionLabel="Retry" onAction={reload} />
      </View>
    );
  }

  return <NewPurchaseForm fromLowStock={fromLowStock} medicines={data.medicines} suppliers={data.suppliers} lowStock={data.lowStock} />;
};

const NewPurchaseForm: React.FC<{
  fromLowStock: boolean;
  medicines: Medicine[];
  suppliers: Supplier[];
  lowStock: { medicineId: string; currentStock: number; lowStockThreshold: number }[];
}> = ({ fromLowStock, medicines, suppliers, lowStock }) => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const toast = useToast();

  const [supplierId, setSupplierId] = useState('');
  const [items, setItems] = useState<ItemDraft[]>(() =>
    fromLowStock
      ? lowStock.slice(0, 5).map((r, i) => {
          const med = medicines.find((m) => m.id === r.medicineId);
          return {
            medicineId: r.medicineId,
            name: med?.name ?? 'Unknown',
            batchNo: `NEW-${1000 + i}`,
            qty: String(Math.max(r.lowStockThreshold * 2 - r.currentStock, 0)),
            unitCost: String(med?.purchasePrice ?? 0),
            expiry: '',
            taxRate: med?.taxRate ?? 0,
            salePrice: med?.salePrice ?? 0,
          };
        })
      : [],
  );
  const [discount, setDiscount] = useState('0');
  const [supplierInvoiceNo, setSupplierInvoiceNo] = useState('');
  const [supplierPicker, setSupplierPicker] = useState(false);
  const [medicinePicker, setMedicinePicker] = useState(false);
  const [itemEditor, setItemEditor] = useState(false);
  const [draft, setDraft] = useState<ItemDraft | null>(null);
  const [error, setError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const unitCostRef = useRef<TextInputInstance>(null);
  const batchNoRef = useRef<TextInputInstance>(null);
  const expiryRef = useRef<TextInputInstance>(null);
  const receiveKeyRef = useRef(createIdempotencyKey('purchase-receive'));
  const draftKeyRef = useRef(createIdempotencyKey('purchase-draft'));

  const totals = useMemo(() => {
    const subtotal = items.reduce((s, i) => s + (Number(i.qty) || 0) * (Number(i.unitCost) || 0), 0);
    const discountAmount = Math.max(0, Number(discount) || 0);
    return { subtotal, discount: discountAmount, total: Math.max(0, subtotal - discountAmount) };
  }, [items, discount]);

  const openNewItem = () => {
    setDraft({ medicineId: '', name: '', batchNo: `NEW-${Math.floor(Math.random() * 9000 + 1000)}`, qty: '', unitCost: '', expiry: '', taxRate: 0, salePrice: 0 });
    setError(undefined);
    setItemEditor(true);
  };

  const saveItem = () => {
    if (!draft) return;
    if (!draft.medicineId) {
      setError('Select a medicine');
      return;
    }
    const qty = Number(draft.qty);
    const cost = Number(draft.unitCost);
    if (!qty || qty <= 0) {
      setError('Enter a valid quantity');
      return;
    }
    if (!cost || cost <= 0) {
      setError('Enter a valid unit cost');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.expiry.trim())) {
      setError('Expiry must be YYYY-MM-DD (e.g. 2027-05-01)');
      return;
    }
    const batchNo = draft.batchNo.trim();
    if (!batchNo) {
      setError('Enter a batch number');
      return;
    }
    if (items.some((i) => i.medicineId === draft.medicineId && i.batchNo.trim().toLowerCase() === batchNo.toLowerCase())) {
      setError('This medicine and batch number are already on the purchase');
      return;
    }
    const med = medicines.find((m) => m.id === draft.medicineId);
    const item: ItemDraft = {
      ...draft,
      batchNo,
      name: med?.name ?? draft.name,
      taxRate: med?.taxRate ?? 0,
      salePrice: med?.salePrice ?? (Number(draft.unitCost) || 0),
    };
    // Do not replace by medicineId: one PO may legitimately receive multiple batches of the
    // same medicine, each with its own batch number/expiry/cost.
    setItems((prev) => [...prev, item]);
    setItemEditor(false);
    setDraft(null);
  };

  const persist = async (receiveNow: boolean) => {
    if (saving) return;
    if (!supplierId) {
      toast.show('Select a supplier first', 'error');
      return;
    }
    if (items.length === 0) {
      toast.show('Add at least one item', 'error');
      return;
    }
    if (items.some((i) => !Number.isInteger(Number(i.qty)) || Number(i.qty) <= 0 || Number(i.unitCost) < 0 || !/^\d{4}-\d{2}-\d{2}$/.test(i.expiry.trim()))) {
      toast.show('Review item quantities, costs and expiry dates before saving', 'error');
      return;
    }
    if (totals.discount > totals.subtotal) {
      toast.show('Discount cannot exceed the purchase subtotal', 'error');
      return;
    }

    let allocatedDiscount = 0;
    const payloadItems: CreatePurchaseItemInput[] = items.map((i, index) => {
      const lineGross = (Number(i.qty) || 0) * (Number(i.unitCost) || 0);
      const isLast = index === items.length - 1;
      const share = totals.subtotal > 0 ? lineGross / totals.subtotal : 0;
      const lineDiscount = isLast
        ? Math.round((totals.discount - allocatedDiscount) * 100) / 100
        : Math.round(totals.discount * share * 100) / 100;
      allocatedDiscount += lineDiscount;
      return {
        medicineId: i.medicineId,
        batchNumber: i.batchNo,
        quantity: Number(i.qty) || 0,
        purchasePrice: Number(i.unitCost) || 0,
        salePrice: i.salePrice || Number(i.unitCost) || 0,
        expiryDate: i.expiry.trim(),
        discount: lineDiscount,
      };
    });

    setSaving(true);
    try {
      await createPurchase(
        {
          supplierId,
          items: payloadItems,
          supplierInvoiceNo: supplierInvoiceNo.trim() || undefined,
          receiveNow,
        },
        receiveNow ? receiveKeyRef.current : draftKeyRef.current,
      );
      toast.show(receiveNow ? 'Purchase received — stock updated' : 'Draft saved');
      navigation.goBack();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Could not save purchase', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title="New Purchase Order" onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Card style={styles.card}>
          <SelectField
            label="Supplier"
            required
            value={suppliers.find((s) => s.id === supplierId)?.name}
            placeholder="Select supplier"
            onPress={() => setSupplierPicker(true)}
            leftIcon="store"
          />
          <Input
            label="Supplier Invoice No."
            value={supplierInvoiceNo}
            onChangeText={setSupplierInvoiceNo}
            placeholder="Optional reference from supplier"
          />
        </Card>

        <Card style={styles.card}>
          <View style={styles.sectionRow}>
            <Text style={[styles.sectionTitle, { color: c.text }]}>Items ({items.length})</Text>
            <Pressable onPress={openNewItem} accessibilityRole="button" style={styles.addItemBtn}>
              <Icon name="plus" size={15} color={c.primary} />
              <Text style={[styles.addItemText, { color: c.primary }]}>Add Item</Text>
            </Pressable>
          </View>
          {items.length === 0 ? (
            <Text style={[styles.empty, { color: c.textSecondary }]}>
              {fromLowStock
                ? 'Low stock items pre-filled below the minimum — adjust and save.'
                : 'Add medicines, quantities and expiry dates.'}
            </Text>
          ) : (
            items.map((item, idx) => (
              <View key={`${item.medicineId}-${idx}`} style={styles.itemRow}>
                <View style={styles.itemTexts}>
                  <Text style={[styles.itemName, { color: c.text }]} numberOfLines={1}>
                    {item.name} · {item.batchNo}
                  </Text>
                  <Text style={[styles.itemSub, { color: c.textSecondary }]} numberOfLines={1}>
                    {item.qty} × {formatMoney(Number(item.unitCost) || 0)} · Exp {item.expiry || '—'}
                  </Text>
                </View>
                <Text style={[styles.itemTotal, { color: c.text }]}>
                  {formatMoney((Number(item.qty) || 0) * (Number(item.unitCost) || 0), 0)}
                </Text>
                <Pressable
                  onPress={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel="Remove item"
                >
                  <Icon name="trash" size={16} color={c.error} />
                </Pressable>
              </View>
            ))
          )}
        </Card>

        <Card style={styles.card}>
          <View style={styles.totalRow}>
            <Text style={[styles.totalLabel, { color: c.textSecondary }]}>Subtotal</Text>
            <Text style={[styles.totalValue, { color: c.text }]}>{formatMoney(totals.subtotal)}</Text>
          </View>
          <View style={styles.discountRow}>
            <Text style={[styles.totalLabel, { color: c.textSecondary }]}>Discount</Text>
            <TextInput
              style={[styles.discountInput, { borderColor: c.border, color: c.text }]}
              value={discount}
              onChangeText={(t) => setDiscount(t.replace(/[^0-9.]/g, ''))}
              keyboardType="decimal-pad"
            />
          </View>
          <View style={[styles.totalRow, styles.grandRow]}>
            <Text style={[styles.grandLabel, { color: c.text }]}>Total</Text>
            <Text style={[styles.grandValue, { color: c.primaryDark }]}>{formatMoney(totals.total)}</Text>
          </View>
        </Card>

        <View style={styles.actions}>
          <Button title="Save & Receive Stock" onPress={() => persist(true)} loading={saving} />
          <Button title="Save as Draft" variant="outline" onPress={() => persist(false)} disabled={saving} />
        </View>
      </ScrollView>
      </KeyboardAvoidingView>

      <SelectModal
        visible={supplierPicker}
        title="Supplier"
        options={suppliers.map((s) => ({ id: s.id, label: s.name, sub: s.contactPerson, meta: s.outstanding > 0 ? `Due ${formatMoney(s.outstanding, 0)}` : undefined }))}
        selectedId={supplierId}
        onSelect={setSupplierId}
        onClose={() => setSupplierPicker(false)}
      />

      <SelectModal
        visible={medicinePicker}
        title="Medicine"
        options={medicines.map((m) => ({ id: m.id, label: m.name, sub: `${m.generic} · ${m.strength}` }))}
        selectedId={draft?.medicineId}
        onSelect={(id) => {
          const med = medicines.find((m) => m.id === id);
          setDraft((prev) =>
            prev
              ? { ...prev, medicineId: id, name: med?.name ?? '', unitCost: prev.unitCost || String(med?.purchasePrice ?? ''), taxRate: med?.taxRate ?? 0, salePrice: med?.salePrice ?? 0 }
              : prev,
          );
        }}
        onClose={() => setMedicinePicker(false)}
      />

      <AppModal visible={itemEditor} onClose={() => setItemEditor(false)}>
        <Text style={[styles.modalTitle, { color: c.text }]}>Purchase Item</Text>
        <SelectField
          label="Medicine"
          required
          value={medicines.find((m) => m.id === draft?.medicineId)?.name}
          placeholder="Select medicine"
          onPress={() => setMedicinePicker(true)}
          leftIcon="pharmacy"
        />
        {draft ? (
          <>
            <View style={styles.modalGrid}>
              <View style={styles.modalField}>
                <Input
                  label="Quantity"
                  required
                  value={draft.qty}
                  onChangeText={(t) => setDraft({ ...draft, qty: t.replace(/[^0-9]/g, '') })}
                  keyboardType="number-pad"
                  placeholder="0"
                  returnKeyType="next"
                  onSubmitEditing={() => unitCostRef.current?.focus()}
                />
              </View>
              <View style={styles.modalField}>
                <Input
                  ref={unitCostRef}
                  label="Unit Cost"
                  required
                  value={draft.unitCost}
                  onChangeText={(t) => setDraft({ ...draft, unitCost: t.replace(/[^0-9.]/g, '') })}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                  returnKeyType="next"
                  onSubmitEditing={() => batchNoRef.current?.focus()}
                />
              </View>
            </View>
            <Input
              ref={batchNoRef}
              label="Batch Number"
              required
              value={draft.batchNo}
              onChangeText={(t) => setDraft({ ...draft, batchNo: t.toUpperCase() })}
              placeholder="e.g. PE-2425"
              returnKeyType="next"
              onSubmitEditing={() => expiryRef.current?.focus()}
            />
            <Input
              ref={expiryRef}
              label="Expiry Date"
              required
              value={draft.expiry}
              onChangeText={(t) => setDraft({ ...draft, expiry: t })}
              placeholder="YYYY-MM-DD"
              error={error}
              returnKeyType="done"
              onSubmitEditing={saveItem}
            />
          </>
        ) : null}
        <View style={styles.modalActions}>
          <Button title="Add Item" onPress={saveItem} />
          <Button title="Cancel" variant="ghost" onPress={() => setItemEditor(false)} />
        </View>
      </AppModal>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  errorText: { textAlign: 'center', paddingHorizontal: 24, paddingTop: 24 },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  card: {
    padding: 16,
    marginBottom: 14,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  addItemBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  addItemText: {
    fontSize: 13,
    fontWeight: '700',
  },
  empty: {
    fontSize: 13,
    lineHeight: 18,
    paddingVertical: 6,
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
    width: 76,
    textAlign: 'right',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 5,
  },
  totalLabel: {
    fontSize: 13.5,
  },
  totalValue: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  discountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 5,
  },
  discountInput: {
    width: 100,
    borderWidth: 1.5,
    borderRadius: 10,
    height: 38,
    paddingHorizontal: 12,
    fontSize: 14,
    textAlign: 'right',
  },
  grandRow: {
    paddingTop: 10,
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: 'rgba(226, 232, 240, 0.8)',
  },
  grandLabel: {
    fontSize: 15,
    fontWeight: '800',
  },
  grandValue: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  actions: {
    gap: 10,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
    marginBottom: 12,
  },
  modalGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  modalField: {
    flex: 1,
  },
  modalActions: {
    gap: 8,
  },
});
