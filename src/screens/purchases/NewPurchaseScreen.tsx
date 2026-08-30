import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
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
import { useAuth } from '../../auth/AuthContext';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';
import { createPurchase, lowStockMedicines, medicines, stockOf, supplierById, suppliers } from '../../data/store';
import { PurchaseItem } from '../../types';
import { formatMoney } from '../../utils/format';

type Nav = NativeStackNavigationProp<MainStackParamList>;

interface ItemDraft {
  medicineId: string;
  name: string;
  batchNo: string;
  qty: string;
  unitCost: string;
  expiry: string;
  taxRate: number;
}

export const NewPurchaseScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<MainStackParamList, 'NewPurchase'>>();
  const { user } = useAuth();
  const toast = useToast();

  const [supplierId, setSupplierId] = useState('');
  const [items, setItems] = useState<ItemDraft[]>(() =>
    route.params?.fromLowStock
      ? lowStockMedicines().slice(0, 5).map((m, i) => ({
          medicineId: m.id,
          name: m.name,
          batchNo: `NEW-${1000 + i}`,
          qty: String(Math.max(m.minStockLevel * 2 - stockOf(m.id), 0)),
          unitCost: String(m.purchasePrice),
          expiry: '',
          taxRate: m.taxRate,
        }))
      : [],
  );
  const [discount, setDiscount] = useState('0');
  const [notes, setNotes] = useState('');
  const [supplierPicker, setSupplierPicker] = useState(false);
  const [medicinePicker, setMedicinePicker] = useState(false);
  const [itemEditor, setItemEditor] = useState(false);
  const [draft, setDraft] = useState<ItemDraft | null>(null);
  const [error, setError] = useState<string | undefined>();

  const totals = useMemo(() => {
    const subtotal = items.reduce((s, i) => s + (Number(i.qty) || 0) * (Number(i.unitCost) || 0), 0);
    const tax = items.reduce(
      (s, i) => s + ((Number(i.qty) || 0) * (Number(i.unitCost) || 0) * i.taxRate) / 100,
      0,
    );
    const total = subtotal - (Number(discount) || 0) + tax;
    return { subtotal, tax, total };
  }, [items, discount]);

  const openNewItem = () => {
    setDraft({ medicineId: '', name: '', batchNo: `NEW-${Math.floor(Math.random() * 9000 + 1000)}`, qty: '', unitCost: '', expiry: '', taxRate: 0 });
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
    const med = medicines.find((m) => m.id === draft.medicineId);
    const item: ItemDraft = { ...draft, name: med?.name ?? draft.name, taxRate: med?.taxRate ?? 0 };
    setItems((prev) => [...prev.filter((i) => i.medicineId !== item.medicineId), item]);
    setItemEditor(false);
    setDraft(null);
  };

  const persist = (status: 'draft' | 'received') => {
    if (!supplierId) {
      toast.show('Select a supplier first', 'error');
      return;
    }
    if (items.length === 0) {
      toast.show('Add at least one item', 'error');
      return;
    }
    const payloadItems: PurchaseItem[] = items.map((i) => ({
      medicineId: i.medicineId,
      name: i.name,
      batchNo: i.batchNo,
      qty: Number(i.qty) || 0,
      unitCost: Number(i.unitCost) || 0,
      expiry: i.expiry.trim(),
      taxRate: i.taxRate,
    }));
    createPurchase({
      supplierId,
      items: payloadItems,
      discount: Number(discount) || 0,
      notes: notes.trim() || undefined,
      status,
      by: user?.name ?? 'You',
    });
    toast.show(status === 'received' ? 'Purchase received — stock updated' : 'Draft saved');
    navigation.goBack();
  };

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title="New Purchase Order" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Card style={styles.card}>
          <SelectField
            label="Supplier"
            required
            value={supplierById(supplierId)?.name}
            placeholder="Select supplier"
            onPress={() => setSupplierPicker(true)}
            leftIcon="store"
          />
          <Input
            label="Notes"
            value={notes}
            onChangeText={setNotes}
            placeholder="Optional notes for this order"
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
              {route.params?.fromLowStock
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
          {totals.tax > 0 ? (
            <View style={styles.totalRow}>
              <Text style={[styles.totalLabel, { color: c.textSecondary }]}>Tax</Text>
              <Text style={[styles.totalValue, { color: c.text }]}>{formatMoney(totals.tax)}</Text>
            </View>
          ) : null}
          <View style={[styles.totalRow, styles.grandRow]}>
            <Text style={[styles.grandLabel, { color: c.text }]}>Total</Text>
            <Text style={[styles.grandValue, { color: c.primaryDark }]}>{formatMoney(totals.total)}</Text>
          </View>
        </Card>

        <View style={styles.actions}>
          <Button title="Save & Receive Stock" onPress={() => persist('received')} />
          <Button title="Save as Draft" variant="outline" onPress={() => persist('draft')} />
        </View>
      </ScrollView>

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
              ? { ...prev, medicineId: id, name: med?.name ?? '', unitCost: prev.unitCost || String(med?.purchasePrice ?? ''), taxRate: med?.taxRate ?? 0 }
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
                />
              </View>
              <View style={styles.modalField}>
                <Input
                  label="Unit Cost"
                  required
                  value={draft.unitCost}
                  onChangeText={(t) => setDraft({ ...draft, unitCost: t.replace(/[^0-9.]/g, '') })}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                />
              </View>
            </View>
            <Input
              label="Batch Number"
              required
              value={draft.batchNo}
              onChangeText={(t) => setDraft({ ...draft, batchNo: t.toUpperCase() })}
              placeholder="e.g. PE-2425"
            />
            <Input
              label="Expiry Date"
              required
              value={draft.expiry}
              onChangeText={(t) => setDraft({ ...draft, expiry: t })}
              placeholder="YYYY-MM-DD"
              error={error}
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
