import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { Chip } from '../../components/Chip';
import { SectionHeader } from '../../components/SectionHeader';
import { ToggleRow } from '../../components/ToggleRow';
import { KeyboardAwareScreen } from '../../components/KeyboardAwareScreen';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

const CURRENCIES = [
  { key: 'PKR', label: 'PKR (Rs)' },
  { key: 'USD', label: 'USD ($)' },
  { key: 'GBP', label: 'GBP (£)' },
  { key: 'AED', label: 'AED (د.إ)' },
];

export const CurrencyTaxScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const toast = useToast();
  const [currency, setCurrency] = useState('PKR');
  const [defaultTax, setDefaultTax] = useState('0');
  const [vitaminTax, setVitaminTax] = useState('5');
  const [taxInclusive, setTaxInclusive] = useState(false);
  const [taxLabel, setTaxLabel] = useState('GST');

  const dirty = useMemo(
    () => currency !== 'PKR' || defaultTax !== '0' || vitaminTax !== '5' || taxInclusive || taxLabel !== 'GST',
    [currency, defaultTax, vitaminTax, taxInclusive, taxLabel],
  );

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title="Currency & Tax" onBack={() => navigation.goBack()} />
      <KeyboardAwareScreen topSpacing={12} bottomSpacing={24} includeTopInset={false}>
        <Card style={styles.card}>
          <SectionHeader title="Display Currency" />
          <View style={styles.chips}>
            {CURRENCIES.map((cur) => (
              <Chip key={cur.key} label={cur.label} selected={currency === cur.key} onPress={() => setCurrency(cur.key)} />
            ))}
          </View>
          <View style={styles.note}>
            <Text style={[styles.noteText, { color: c.textSecondary }]}>
              Applies to every price, total and report. Existing records keep their original currency.
            </Text>
          </View>
        </Card>

        <Card style={styles.card}>
          <SectionHeader title="Tax Rules" />
          <Input
            label="Default Tax Rate (%)"
            value={defaultTax}
            onChangeText={(t) => setDefaultTax(t.replace(/[^0-9.]/g, ''))}
            keyboardType="decimal-pad"
            leftIcon="percent"
          />
          <Input
            label="Supplements / Vitamins Tax (%)"
            value={vitaminTax}
            onChangeText={(t) => setVitaminTax(t.replace(/[^0-9.]/g, ''))}
            keyboardType="decimal-pad"
            leftIcon="percent"
          />
          <Input label="Tax Label on Receipts" value={taxLabel} onChangeText={setTaxLabel} placeholder="GST / VAT / Sales Tax" />
          <ToggleRow
            label="Prices include tax"
            description="Show tax-inclusive prices on shelf and at POS"
            value={taxInclusive}
            onChange={setTaxInclusive}
          />
        </Card>

        <Button
          title={dirty ? 'Save Settings' : 'Saved'}
          disabled={!dirty}
          onPress={() => {
            toast.show('Currency & tax settings saved');
            navigation.goBack();
          }}
        />
      </KeyboardAwareScreen>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: {
    padding: 16,
    marginBottom: 14,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  note: {
    marginTop: 12,
  },
  noteText: {
    fontSize: 12,
    lineHeight: 17,
  },
});
