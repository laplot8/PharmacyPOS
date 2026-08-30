import React, { useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, TextInputInstance, View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Chip } from '../../components/Chip';
import { Checkbox } from '../../components/Checkbox';
import { SelectField } from '../../components/SelectField';
import { SelectModal } from '../../components/SelectModal';
import { KeyboardAwareScreen } from '../../components/KeyboardAwareScreen';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';
import {
  brandById, brands, categories, categoryById, manufacturerById, manufacturers,
  medicineById, upsertMedicine,
} from '../../data/store';
import { generateBarcode } from '../../utils/format';
import { MedicineForm as MedicineFormType } from '../../types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

const FORMS: MedicineFormType[] = ['Tablet', 'Capsule', 'Syrup', 'Injection', 'Cream', 'Drops', 'Ointment', 'Inhaler'];

export const MedicineFormScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<MainStackParamList, 'MedicineForm'>>();
  const toast = useToast();
  const editing = route.params?.id ? medicineById(route.params.id) : undefined;

  const genericRef = useRef<TextInputInstance>(null);
  const strengthRef = useRef<TextInputInstance>(null);
  const purchaseRef = useRef<TextInputInstance>(null);
  const saleRef = useRef<TextInputInstance>(null);
  const taxRef = useRef<TextInputInstance>(null);
  const minStockRef = useRef<TextInputInstance>(null);

  const [name, setName] = useState(editing?.name ?? '');
  const [generic, setGeneric] = useState(editing?.generic ?? '');
  const [strength, setStrength] = useState(editing?.strength ?? '');
  const [form, setForm] = useState<MedicineFormType>(editing?.form ?? 'Tablet');
  const [categoryId, setCategoryId] = useState(editing?.categoryId ?? categories[0].id);
  const [brandId, setBrandId] = useState(editing?.brandId ?? brands[0].id);
  const [manufacturerId, setManufacturerId] = useState(editing?.manufacturerId ?? manufacturers[0].id);
  const [barcode, setBarcode] = useState(editing?.barcode ?? '');
  const [purchasePrice, setPurchasePrice] = useState(editing ? String(editing.purchasePrice) : '');
  const [salePrice, setSalePrice] = useState(editing ? String(editing.salePrice) : '');
  const [taxRate, setTaxRate] = useState(editing ? String(editing.taxRate) : '0');
  const [minStockLevel, setMinStockLevel] = useState(editing ? String(editing.minStockLevel) : '10');
  const [requiresRx, setRequiresRx] = useState(editing?.requiresRx ?? false);
  const [description, setDescription] = useState(editing?.description ?? '');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [saving, setSaving] = useState(false);
  const [picker, setPicker] = useState<'category' | 'brand' | 'manufacturer' | null>(null);

  const categoryOptions = useMemo(
    () => categories.map((cat) => ({ id: cat.id, label: cat.name, sub: cat.description })),
    [],
  );
  const brandOptions = useMemo(() => brands.map((b) => ({ id: b.id, label: b.name, sub: b.description })), []);
  const manufacturerOptions = useMemo(
    () => manufacturers.map((m) => ({ id: m.id, label: m.name, sub: m.country })),
    [],
  );

  const validate = () => {
    const next: typeof errors = {};
    if (!name.trim()) next.name = 'Medicine name is required';
    if (!generic.trim()) next.generic = 'Generic name is required';
    const sale = Number(salePrice);
    if (!salePrice || Number.isNaN(sale) || sale <= 0) next.salePrice = 'Enter a valid sale price';
    const purchase = Number(purchasePrice);
    if (purchasePrice && (Number.isNaN(purchase) || purchase < 0)) next.purchasePrice = 'Enter a valid price';
    const minStock = Number(minStockLevel);
    if (minStockLevel === '' || Number.isNaN(minStock) || minStock < 0) next.minStockLevel = 'Enter a valid level';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const save = () => {
    if (saving) return;
    if (!validate()) return;
    setSaving(true);
    setTimeout(() => {
      upsertMedicine({
        id: editing?.id,
        name: name.trim(),
        generic: generic.trim(),
        strength: strength.trim(),
        form,
        categoryId,
        brandId,
        manufacturerId,
        barcode: barcode.trim() || generateBarcode(name),
        purchasePrice: Number(purchasePrice) || 0,
        salePrice: Number(salePrice),
        taxRate: Number(taxRate) || 0,
        minStockLevel: Number(minStockLevel) || 0,
        requiresRx,
        description: description.trim() || undefined,
      });
      toast.show(editing ? 'Medicine updated' : 'Medicine added to catalog');
      setSaving(false);
      navigation.goBack();
    }, 700);
  };

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader
        title={editing ? 'Edit Medicine' : 'Add Medicine'}
        onBack={() => navigation.goBack()}
      />
      <KeyboardAwareScreen topSpacing={12} bottomSpacing={24} includeTopInset={false}>
        <Card style={styles.card}>
          <Input
            label="Medicine Name"
            required
            value={name}
            onChangeText={setName}
            placeholder="e.g. Panadol Extra"
            leftIcon="pharmacy"
            error={errors.name}
            returnKeyType="next"
            onSubmitEditing={() => genericRef.current?.focus()}
            submitBehavior="submit"
          />
          <Input
            ref={genericRef}
            label="Generic Name"
            required
            value={generic}
            onChangeText={setGeneric}
            placeholder="e.g. Paracetamol + Caffeine"
            error={errors.generic}
            returnKeyType="next"
            onSubmitEditing={() => strengthRef.current?.focus()}
            submitBehavior="submit"
          />
          <Input
            ref={strengthRef}
            label="Strength"
            value={strength}
            onChangeText={setStrength}
            placeholder="e.g. 500mg"
            returnKeyType="done"
          />

          <Text style={[styles.fieldLabel, { color: c.text }]}>Dosage Form</Text>
          <View style={styles.chips}>
            {FORMS.map((f) => (
              <Chip key={f} label={f} selected={form === f} onPress={() => setForm(f)} />
            ))}
          </View>
        </Card>

        <Card style={styles.card}>
          <SelectField
            label="Category"
            required
            value={categoryById(categoryId)?.name}
            onPress={() => setPicker('category')}
            leftIcon="tag"
          />
          <SelectField
            label="Brand"
            value={brandById(brandId)?.name}
            onPress={() => setPicker('brand')}
            leftIcon="verified"
          />
          <SelectField
            label="Manufacturer"
            value={manufacturerById(manufacturerId)?.name}
            onPress={() => setPicker('manufacturer')}
            leftIcon="store"
          />
          <View style={styles.barcodeRow}>
            <View style={styles.barcodeField}>
              <Input
                label="Barcode"
                value={barcode}
                onChangeText={(t) => setBarcode(t.replace(/[^0-9]/g, '').slice(0, 13))}
                placeholder="EAN-13"
                keyboardType="number-pad"
              />
            </View>
            <Button
              title="Generate"
              variant="outline"
              fullWidth={false}
              style={styles.genBtn}
              onPress={() => setBarcode(generateBarcode(name || 'med'))}
            />
          </View>
        </Card>

        <Card style={styles.card}>
          <Input
            ref={purchaseRef}
            label="Purchase Price"
            required
            value={purchasePrice}
            onChangeText={(t) => setPurchasePrice(t.replace(/[^0-9.]/g, ''))}
            placeholder="0.00"
            keyboardType="decimal-pad"
            leftIcon="money"
            error={errors.purchasePrice}
            returnKeyType="next"
            onSubmitEditing={() => saleRef.current?.focus()}
            submitBehavior="submit"
          />
          <Input
            ref={saleRef}
            label="Sale Price"
            required
            value={salePrice}
            onChangeText={(t) => setSalePrice(t.replace(/[^0-9.]/g, ''))}
            placeholder="0.00"
            keyboardType="decimal-pad"
            leftIcon="money"
            error={errors.salePrice}
            returnKeyType="next"
            onSubmitEditing={() => taxRef.current?.focus()}
            submitBehavior="submit"
          />
          <Input
            ref={taxRef}
            label="Tax Rate (%)"
            value={taxRate}
            onChangeText={(t) => setTaxRate(t.replace(/[^0-9.]/g, ''))}
            placeholder="0"
            keyboardType="decimal-pad"
            returnKeyType="next"
            onSubmitEditing={() => minStockRef.current?.focus()}
            submitBehavior="submit"
          />
          <Input
            ref={minStockRef}
            label="Minimum Stock Level"
            required
            value={minStockLevel}
            onChangeText={(t) => setMinStockLevel(t.replace(/[^0-9]/g, ''))}
            placeholder="10"
            keyboardType="number-pad"
            error={errors.minStockLevel}
            returnKeyType="done"
          />
          <View style={styles.rxRow}>
            <Checkbox checked={requiresRx} onPress={() => setRequiresRx((v) => !v)} label="Prescription required (Rx)" />
          </View>
          <Input
            label="Description"
            value={description}
            onChangeText={setDescription}
            placeholder="Notes about this medicine (optional)"
            multiline
            style={styles.multiline}
          />
        </Card>

        <View style={styles.actions}>
          <Button title={editing ? 'Save Changes' : 'Add Medicine'} onPress={save} loading={saving} />
        </View>
      </KeyboardAwareScreen>

      <SelectModal
        visible={picker === 'category'}
        title="Category"
        options={categoryOptions}
        selectedId={categoryId}
        onSelect={setCategoryId}
        onClose={() => setPicker(null)}
      />
      <SelectModal
        visible={picker === 'brand'}
        title="Brand"
        options={brandOptions}
        selectedId={brandId}
        onSelect={setBrandId}
        onClose={() => setPicker(null)}
      />
      <SelectModal
        visible={picker === 'manufacturer'}
        title="Manufacturer"
        options={manufacturerOptions}
        selectedId={manufacturerId}
        onSelect={setManufacturerId}
        onClose={() => setPicker(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: {
    padding: 16,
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
    flexWrap: 'wrap',
    gap: 8,
  },
  barcodeRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
  },
  barcodeField: {
    flex: 1,
  },
  genBtn: {
    height: 54,
    marginBottom: 12,
    paddingHorizontal: 18,
  },
  rxRow: {
    marginTop: 2,
    marginBottom: 6,
  },
  multiline: {
    height: 84,
    paddingTop: 14,
    textAlignVertical: 'top',
  },
  actions: {
    marginTop: 2,
  },
});
