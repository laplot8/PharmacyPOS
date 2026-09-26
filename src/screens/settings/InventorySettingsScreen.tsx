import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { SectionHeader } from '../../components/SectionHeader';
import { ToggleRow } from '../../components/ToggleRow';
import { EmptyState } from '../../components/EmptyState';
import { KeyboardAwareScreen } from '../../components/KeyboardAwareScreen';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';
import { useApiOnce } from '../../api/hooks';
import { getPharmacySettings, updatePharmacySettings, PharmacySettingsFull } from '../../api/settings.api';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const InventorySettingsScreen: React.FC = () => {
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
        <AppHeader title="Inventory Rules" onBack={() => navigation.goBack()} />
        <EmptyState icon="alert-circle" title="Couldn't load settings" message={error} actionLabel="Retry" onAction={reload} />
      </View>
    );
  }

  return <InventorySettingsForm initial={settings} />;
};

const InventorySettingsForm: React.FC<{ initial: PharmacySettingsFull }> = ({ initial }) => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const toast = useToast();
  const [defaultMinStock, setDefaultMinStock] = useState(String(initial.lowStockDefaultThreshold));
  const [expiryWarnDays, setExpiryWarnDays] = useState(String(initial.expiryWarningDays));
  const [fefo, setFefo] = useState(initial.fefoEnforced);
  const [saving, setSaving] = useState(false);

  const dirty =
    defaultMinStock !== String(initial.lowStockDefaultThreshold) ||
    expiryWarnDays !== String(initial.expiryWarningDays) ||
    fefo !== initial.fefoEnforced;

  const save = async () => {
    setSaving(true);
    try {
      await updatePharmacySettings({
        lowStockDefaultThreshold: Number(defaultMinStock) || 0,
        expiryWarningDays: Number(expiryWarnDays) || 1,
        fefoEnforced: fefo,
      });
      toast.show('Inventory rules saved');
      navigation.goBack();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Could not save rules', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title="Inventory Rules" onBack={() => navigation.goBack()} />
      <KeyboardAwareScreen topSpacing={12} bottomSpacing={24} includeTopInset={false}>
        <Card style={styles.card}>
          <SectionHeader title="Stock Thresholds" />
          <Input
            label="Default Minimum Stock Level"
            value={defaultMinStock}
            onChangeText={(t) => setDefaultMinStock(t.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            leftIcon="alert"
          />
          <Input
            label="Expiry Warning Window (days)"
            value={expiryWarnDays}
            onChangeText={(t) => setExpiryWarnDays(t.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            leftIcon="clock"
          />
          <View style={styles.note}>
            <Text style={[styles.noteText, { color: c.textSecondary }]}>
              New medicines without a custom level use this default. Expiry alerts appear {expiryWarnDays || 0} days before the expiry date.
            </Text>
          </View>
        </Card>

        <Card style={styles.card}>
          <SectionHeader title="Stock Policies" />
          <ToggleRow
            label="Enforce FEFO at POS"
            description="First-Expiring-First-Out batch is preselected when adding items"
            value={fefo}
            onChange={setFefo}
          />
        </Card>

        <Button
          title={dirty ? 'Save Rules' : 'Saved'}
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
  note: {
    marginTop: 12,
  },
  noteText: {
    fontSize: 12,
    lineHeight: 17,
  },
});
