import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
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
import { EmptyState } from '../../components/EmptyState';
import { KeyboardAwareScreen } from '../../components/KeyboardAwareScreen';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';
import { useApiOnce } from '../../api/hooks';
import { getPharmacySettings, updatePharmacySettings, PharmacySettingsFull } from '../../api/settings.api';
import { setCurrencySymbol } from '../../utils/format';

type Nav = NativeStackNavigationProp<MainStackParamList>;

const CURRENCIES = [
  { key: 'PKR', symbol: 'Rs', label: 'PKR (Rs)' },
  { key: 'USD', symbol: '$', label: 'USD ($)' },
  { key: 'GBP', symbol: '£', label: 'GBP (£)' },
  { key: 'AED', symbol: 'د.إ', label: 'AED (د.إ)' },
];

export const CurrencyTaxScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const { data: settings, loading, error, reload } = useApiOnce(getPharmacySettings);

  if (loading || !settings) {
    return (
      <View style={[styles.flex, styles.center, { backgroundColor: c.background }]}>
        <ActivityIndicator color={c.primary} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.flex, { backgroundColor: c.background }]}>
        <AppHeader title="Currency & Tax" onBack={() => navigation.goBack()} />
        <EmptyState icon="alert-circle" title="Couldn't load settings" message={error} actionLabel="Retry" onAction={reload} />
      </View>
    );
  }

  return <CurrencyTaxForm initial={settings} />;
};

const CurrencyTaxForm: React.FC<{ initial: PharmacySettingsFull }> = ({ initial }) => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const toast = useToast();

  const [currency, setCurrency] = useState(initial.currency);
  const [taxPercent, setTaxPercent] = useState(String(initial.taxPercent));
  const [taxInclusive, setTaxInclusive] = useState(initial.taxInclusive);
  const [saving, setSaving] = useState(false);

  const dirty = currency !== initial.currency || taxPercent !== String(initial.taxPercent) || taxInclusive !== initial.taxInclusive;

  const save = async () => {
    setSaving(true);
    try {
      const currencyMeta = CURRENCIES.find((cur) => cur.key === currency);
      const symbol = currencyMeta?.symbol ?? initial.currencySymbol;
      await updatePharmacySettings({
        currency,
        currencySymbol: symbol,
        taxPercent: Number(taxPercent) || 0,
        taxInclusive,
      });
      // Apply immediately so every already-mounted screen (POS, receipts, reports) shows the new
      // symbol on its next render — not just after the next app restart/re-login.
      setCurrencySymbol(symbol);
      toast.show('Currency & tax settings saved');
      navigation.goBack();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Could not save settings', 'error');
    } finally {
      setSaving(false);
    }
  };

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
              Applies to every price, total and report across the pharmacy.
            </Text>
          </View>
        </Card>

        <Card style={styles.card}>
          <SectionHeader title="Tax Rules" />
          <Input
            label="Default Tax Rate (%)"
            value={taxPercent}
            onChangeText={(t) => setTaxPercent(t.replace(/[^0-9.]/g, ''))}
            keyboardType="decimal-pad"
            leftIcon="percent"
          />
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
          loading={saving}
          onPress={save}
        />
      </KeyboardAwareScreen>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  errorText: { textAlign: 'center', paddingHorizontal: 24, paddingTop: 24 },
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
