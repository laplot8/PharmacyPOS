import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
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

export const PosSettingsScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const toast = useToast();
  const [receiptFooter, setReceiptFooter] = useState('Thank you for your visit! Get well soon.');
  const [autoPrint, setAutoPrint] = useState(false);
  const [askCustomer, setAskCustomer] = useState(true);
  const [allowNegative, setAllowNegative] = useState(false);
  const [maxDiscount, setMaxDiscount] = useState('10');
  const [quickAmounts, setQuickAmounts] = useState(true);

  const dirty = useMemo(
    () => autoPrint || askCustomer || allowNegative || maxDiscount !== '10' || !quickAmounts,
    [autoPrint, askCustomer, allowNegative, maxDiscount, quickAmounts],
  );

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title="POS Settings" onBack={() => navigation.goBack()} />
      <KeyboardAwareScreen topSpacing={12} bottomSpacing={24} includeTopInset={false}>
        <Card style={styles.card}>
          <SectionHeader title="Checkout Behavior" />
          <ToggleRow
            label="Ask for customer on every sale"
            description="Prompts the cashier to attach a customer before payment"
            value={askCustomer}
            onChange={setAskCustomer}
          />
          <ToggleRow
            label="Allow negative stock at POS"
            description="Permit selling when on-hand quantity reaches zero"
            value={allowNegative}
            onChange={setAllowNegative}
          />
          <ToggleRow
            label="Show quick-cash amount chips"
            description="Exact, 500, 1000, 2000 and 5000 shortcuts on the payment screen"
            value={quickAmounts}
            onChange={setQuickAmounts}
          />
          <View style={styles.inputGap}>
            <Input
              label="Max Discount Without Approval (%)"
              value={maxDiscount}
              onChangeText={(t) => setMaxDiscount(t.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              leftIcon="percent"
            />
          </View>
        </Card>

        <Card style={styles.card}>
          <SectionHeader title="Printing" />
          <ToggleRow
            label="Auto-print receipt after sale"
            description="Sends the receipt straight to the thermal printer"
            value={autoPrint}
            onChange={setAutoPrint}
          />
          <View style={styles.inputGap}>
            <Input
              label="Receipt Footer Message"
              value={receiptFooter}
              onChangeText={setReceiptFooter}
              multiline
              style={styles.multiline}
            />
          </View>
        </Card>

        <Button
          title={dirty ? 'Save Settings' : 'Saved'}
          disabled={!dirty}
          onPress={() => {
            toast.show('POS settings saved');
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
  inputGap: {
    marginTop: 6,
  },
  multiline: {
    height: 76,
    paddingTop: 14,
    textAlignVertical: 'top',
  },
});
