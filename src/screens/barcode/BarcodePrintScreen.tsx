import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { BarcodeSvg } from '../../components/BarcodeSvg';
import { Chip } from '../../components/Chip';
import { SelectField } from '../../components/SelectField';
import { SelectModal } from '../../components/SelectModal';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';
import { medicines } from '../../data/store';
import { formatMoney } from '../../utils/format';

type Nav = NativeStackNavigationProp<MainStackParamList>;

/**
 * UI-ONLY barcode label printing (Week 1): label preview, size and quantity
 * pickers with a demo print action. Real printing arrives after Week 3.
 */
export const BarcodePrintScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<MainStackParamList, 'BarcodePrint'>>();
  const toast = useToast();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [medicineId, setMedicineId] = useState(route.params?.medicineId ?? medicines[0]?.id ?? '');
  const [size, setSize] = useState('medium');
  const [qty, setQty] = useState(24);

  const medicine = medicines.find((m) => m.id === medicineId);
  const sizes = [
    { key: 'small', label: 'Small 30×20mm' },
    { key: 'medium', label: 'Medium 50×30mm' },
    { key: 'large', label: 'Large 75×50mm' },
  ];
  const previewWidth = size === 'small' ? '62%' : size === 'medium' ? '80%' : '100%';

  const options = useMemo(
    () => medicines.map((m) => ({ id: m.id, label: m.name, sub: `${m.generic} · ${m.strength}` })),
    [],
  );

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title="Print Barcode Labels" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <SelectField
          label="Product"
          required
          value={medicine ? `${medicine.name} · ${medicine.strength}` : undefined}
          placeholder="Select a product"
          onPress={() => setPickerOpen(true)}
          leftIcon="pharmacy"
        />

        <Card style={styles.card}>
          <Text style={[styles.label, { color: c.textSecondary }]}>Label Preview</Text>
          <View style={[styles.previewWrap, { width: previewWidth as unknown as number }]}>
            <View style={[styles.labelCard, { borderColor: c.border }]}>
              <Text style={[styles.labelName, { color: c.text }]} numberOfLines={1}>
                {medicine?.name ?? '—'}
              </Text>
              <Text style={[styles.labelMeta, { color: c.textSecondary }]} numberOfLines={1}>
                {medicine ? `${medicine.strength} · ${formatMoney(medicine.salePrice)}` : ''}
              </Text>
              <BarcodeSvg value={medicine?.barcode ?? '0000000000000'} height={48} />
            </View>
          </View>
        </Card>

        <Card style={styles.card}>
          <Text style={[styles.label, { color: c.textSecondary }]}>Label Size</Text>
          <View style={styles.chips}>
            {sizes.map((s) => (
              <Chip key={s.key} label={s.label} selected={size === s.key} onPress={() => setSize(s.key)} />
            ))}
          </View>

          <Text style={[styles.label, styles.qtyLabel, { color: c.textSecondary }]}>Quantity (sheets of 24)</Text>
          <View style={styles.qtyRow}>
            {[24, 48, 96].map((n) => (
              <Chip key={n} label={`${n} labels`} selected={qty === n} onPress={() => setQty(n)} />
            ))}
          </View>
          <View style={[styles.inkNote, { backgroundColor: c.surfaceAlt }]}>
            <Icon name="info" size={14} color={c.textSecondary} />
            <Text style={[styles.inkText, { color: c.textSecondary }]}>
              Thermal printer · 203 DPI · labels print as {Math.ceil(qty / 24)} sheet(s)
            </Text>
          </View>
        </Card>

        <Button
          title={`Send ${qty} Labels to Printer`}
          onPress={() => toast.show('Print job queued — printer integration ships after Week 3', 'info')}
        />
      </ScrollView>

      <SelectModal
        visible={pickerOpen}
        title="Product"
        options={options}
        selectedId={medicineId}
        onSelect={setMedicineId}
        onClose={() => setPickerOpen(false)}
      />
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
    marginBottom: 14,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 10,
  },
  qtyLabel: {
    marginTop: 16,
  },
  previewWrap: {
    alignSelf: 'center',
  },
  labelCard: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: 10,
    padding: 10,
    alignItems: 'center',
  },
  labelName: {
    fontSize: 13,
    fontWeight: '800',
  },
  labelMeta: {
    fontSize: 10.5,
    marginBottom: 8,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  qtyRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  inkNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 10,
    padding: 10,
    marginTop: 14,
  },
  inkText: {
    flex: 1,
    fontSize: 11.5,
    lineHeight: 15,
  },
});
