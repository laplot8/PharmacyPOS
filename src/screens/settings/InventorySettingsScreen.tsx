import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { SectionHeader } from '../../components/SectionHeader';
import { ToggleRow } from '../../components/ToggleRow';
import { KeyboardAwareScreen } from '../../components/KeyboardAwareScreen';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const InventorySettingsScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const toast = useToast();
  const [defaultMinStock, setDefaultMinStock] = useState('10');
  const [expiryWarnDays, setExpiryWarnDays] = useState('30');
  const [fefo, setFefo] = useState(true);
  const [disposalApproval, setDisposalApproval] = useState(true);
  const [autoLockExpired, setAutoLockExpired] = useState(true);

  const dirty = useMemo(
    () => defaultMinStock !== '10' || expiryWarnDays !== '30' || !fefo || !disposalApproval || !autoLockExpired,
    [defaultMinStock, expiryWarnDays, fefo, disposalApproval, autoLockExpired],
  );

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
              Medicines missing a custom level use the default. Expiry warnings appear on the dashboard {expiryWarnDays || 0} days before the date.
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
          <ToggleRow
            label="Auto-block expired stock"
            description="Expired batches can never be added to a sale"
            value={autoLockExpired}
            onChange={setAutoLockExpired}
          />
          <ToggleRow
            label="Require admin approval for disposal"
            description="Cashiers cannot destroy stock without an admin"
            value={disposalApproval}
            onChange={setDisposalApproval}
          />
        </Card>

        <Button
          title={dirty ? 'Save Rules' : 'Saved'}
          disabled={!dirty}
          onPress={() => {
            toast.show('Inventory rules saved');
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
  note: {
    marginTop: 12,
  },
  noteText: {
    fontSize: 12,
    lineHeight: 17,
  },
});
