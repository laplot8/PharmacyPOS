import React, { useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Icon, IconName } from '../../components/Icon';
import { Chip } from '../../components/Chip';
import { Input } from '../../components/Input';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';
import { PaymentLine, PaymentMethod } from '../../types';
import { computeTotals } from './cart';
import { formatMoney } from '../../utils/format';
import { createSale, CreateSaleItemInput } from '../../api/sales.api';
import { ApiError, createIdempotencyKey } from '../../api/client';

type Nav = NativeStackNavigationProp<MainStackParamList>;

interface MixedRow {
  key: number;
  method: PaymentMethod;
  amount: string;
}

const METHODS: { key: PaymentMethod; label: string; icon: IconName }[] = [
  { key: 'cash', label: 'Cash', icon: 'cash' },
  { key: 'card', label: 'Card', icon: 'card' },
  { key: 'bank', label: 'Bank', icon: 'bank' },
  { key: 'wallet', label: 'Wallet', icon: 'wallet' },
];

const CASH_QUICK = [500, 1000, 2000, 5000];

export const PaymentScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<MainStackParamList, 'Payment'>>();
  const toast = useToast();
  const draft = route.params.draft;

  const totals = useMemo(() => computeTotals(draft.lines, draft.discount), [draft]);
  const [method, setMethod] = useState<PaymentMethod | 'mixed'>('cash');
  const [received, setReceived] = useState('');
  const [cardRef, setCardRef] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankRef, setBankRef] = useState('');
  const [walletProvider, setWalletProvider] = useState('');
  const [mixedRows, setMixedRows] = useState<MixedRow[]>([{ key: 1, method: 'cash', amount: '' }]);
  const [processing, setProcessing] = useState(false);
  const saleIdempotencyKey = useRef(createIdempotencyKey('sale-checkout'));

  const receivedNum = Number(received) || 0;
  const change = Math.max(0, receivedNum - totals.total);
  const mixedTotal = mixedRows.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const mixedRemaining = totals.total - mixedTotal;

  const buildPayments = (): PaymentLine[] => {
    if (method === 'cash') {
      return [{ method: 'cash', amount: receivedNum, change }];
    }
    if (method === 'card') return [{ method: 'card', amount: totals.total, reference: cardRef }];
    if (method === 'bank') return [{ method: 'bank', amount: totals.total, reference: `${bankName} ${bankRef}`.trim() }];
    if (method === 'wallet') return [{ method: 'wallet', amount: totals.total, reference: walletProvider }];
    return mixedRows
      .filter((r) => Number(r.amount) > 0)
      .map((r) => ({ method: r.method, amount: Number(r.amount) }));
  };

  const validate = (): string | null => {
    if (draft.lines.length === 0) return 'Cart is empty';
    if (method === 'cash') {
      if (receivedNum <= 0) return 'Enter the amount received';
      if (receivedNum < totals.total) return 'Received amount is less than the total';
    }
    if (method === 'card' && !cardRef.trim()) return 'Enter the card reference (last 4 digits)';
    if (method === 'bank' && !bankRef.trim()) return 'Enter the bank transaction reference';
    if (method === 'wallet' && !walletProvider.trim()) return 'Enter the wallet provider / number';
    if (method === 'mixed') {
      if (mixedTotal < totals.total - 0.001) return 'Mixed payments do not cover the total';
    }
    return null;
  };

  /**
   * The cart carries one flat overall discount (Week-1 UX), but the backend's Sale schema applies
   * discount per line item. Prorates the flat amount across lines by revenue share, with the last
   * line absorbing the rounding remainder so the per-line sum always equals `draft.discount` exactly.
   */
  const buildItems = (): CreateSaleItemInput[] => {
    const totalRevenue = draft.lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);
    let allocated = 0;
    return draft.lines.map((line, i) => {
      const isLast = i === draft.lines.length - 1;
      const share = totalRevenue > 0 ? (line.unitPrice * line.qty) / totalRevenue : 0;
      const lineDiscount = isLast ? Math.round((draft.discount - allocated) * 100) / 100 : Math.round(draft.discount * share * 100) / 100;
      allocated += lineDiscount;
      return { medicineId: line.medicineId, batchId: line.batchId, quantity: line.qty, discount: lineDiscount };
    });
  };

  const completeSale = async () => {
    const error = validate();
    if (error) {
      toast.show(error, 'error');
      return;
    }
    if (processing) return;
    setProcessing(true);
    try {
      const sale = await createSale({
        customerId: draft.customerId,
        prescriptionId: draft.prescriptionId,
        items: buildItems(),
        payments: buildPayments().map((p) => ({ method: p.method, amount: p.amount, reference: p.reference })),
      }, saleIdempotencyKey.current);
      navigation.replace('SaleConfirmation', { saleId: sale.id });
    } catch (e) {
      toast.show(e instanceof ApiError ? e.message : 'Could not complete the sale', 'error');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title="Payment" subtitle={`Invoice total ${formatMoney(totals.total)}`} onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Card style={styles.dueCard}>
          <Text style={[styles.dueLabel, { color: c.textSecondary }]}>Amount Due</Text>
          <Text style={[styles.dueValue, { color: c.primaryDark }]}>{formatMoney(totals.total)}</Text>
          <Text style={[styles.dueSub, { color: c.textSecondary }]}>
            {draft.customerName ?? 'Walk-in customer'} · {draft.lines.length} line items
          </Text>
        </Card>

        <Text style={[styles.section, { color: c.text }]}>Payment Method</Text>
        <View style={styles.methodRow}>
          {[...METHODS, { key: 'mixed' as const, label: 'Mixed', icon: 'swap' as IconName }].map((m) => (
            <Chip
              key={m.key}
              label={m.label}
              icon={m.icon}
              selected={method === m.key}
              onPress={() => setMethod(m.key)}
            />
          ))}
        </View>

        {method === 'cash' ? (
          <Card style={styles.panel}>
            <Input
              label="Amount Received"
              required
              value={received}
              onChangeText={(t) => setReceived(t.replace(/[^0-9.]/g, ''))}
              placeholder="0.00"
              keyboardType="decimal-pad"
            />
            <View style={styles.quickRow}>
              <Chip label="Exact" onPress={() => setReceived(totals.total.toFixed(2))} />
              {CASH_QUICK.map((amount) => (
                <Chip key={amount} label={String(amount)} onPress={() => setReceived(String(amount))} />
              ))}
            </View>
            <View style={[styles.changeRow, { backgroundColor: receivedNum >= totals.total ? c.successLight : c.surfaceAlt }]}>
              <Text style={[styles.changeLabel, { color: c.textSecondary }]}>Change Due</Text>
              <Text style={[styles.changeValue, { color: receivedNum >= totals.total ? c.success : c.textDisabled }]}>
                {formatMoney(change)}
              </Text>
            </View>
          </Card>
        ) : null}

        {method === 'card' ? (
          <Card style={styles.panel}>
            <Input
              label="Card Reference (last 4 digits)"
              required
              value={cardRef}
              onChangeText={(t) => setCardRef(t.replace(/[^0-9]/g, '').slice(0, 4))}
              placeholder="e.g. 4421"
              keyboardType="number-pad"
              leftIcon="card"
            />
            <Text style={[styles.note, { color: c.textSecondary }]}>
              Enter the terminal reference so the payment remains traceable in the receipt and audit history.
            </Text>
          </Card>
        ) : null}

        {method === 'bank' ? (
          <Card style={styles.panel}>
            <Input
              label="Bank Name"
              value={bankName}
              onChangeText={setBankName}
              placeholder="e.g. Meezan Bank"
              leftIcon="bank"
            />
            <Input
              label="Transaction Reference"
              required
              value={bankRef}
              onChangeText={setBankRef}
              placeholder="IBFT / TT reference"
              leftIcon="file"
            />
          </Card>
        ) : null}

        {method === 'wallet' ? (
          <Card style={styles.panel}>
            <Input
              label="Wallet Provider / Number"
              required
              value={walletProvider}
              onChangeText={setWalletProvider}
              placeholder="e.g. EasyPaisa 03XX-XXXXXXX"
              leftIcon="wallet"
            />
          </Card>
        ) : null}

        {method === 'mixed' ? (
          <Card style={styles.panel}>
            {mixedRows.map((row) => (
              <View key={row.key} style={styles.mixedRow}>
                <View style={styles.mixedMethod}>
                  <TextInput
                    style={[styles.mixedMethodInput, { borderColor: c.border, color: c.text }]}
                    value={row.method}
                    editable={false}
                  />
                </View>
                <TextInput
                  style={[styles.mixedAmount, { borderColor: c.border, color: c.text }]}
                  value={row.amount}
                  onChangeText={(t) =>
                    setMixedRows((prev) =>
                      prev.map((r) => (r.key === row.key ? { ...r, amount: t.replace(/[^0-9.]/g, '') } : r)),
                    )
                  }
                  placeholder="Amount"
                  placeholderTextColor={c.textDisabled}
                  keyboardType="decimal-pad"
                />
                {mixedRows.length > 1 ? (
                  <Pressable
                    onPress={() => setMixedRows((prev) => prev.filter((r) => r.key !== row.key))}
                    hitSlop={13}
                    accessibilityRole="button"
                    accessibilityLabel="Remove payment line"
                  >
                    <Icon name="trash" size={18} color={c.error} />
                  </Pressable>
                ) : (
                  <View style={styles.spacer18} />
                )}
              </View>
            ))}
            <View style={styles.mixedActions}>
              <Pressable
                onPress={() =>
                  setMixedRows((prev) => [
                    ...prev,
                    { key: Date.now(), method: METHODS[prev.length % METHODS.length].key, amount: '' },
                  ])
                }
                style={[styles.addMixed, { borderColor: c.primary }]}
                accessibilityRole="button"
              >
                <Icon name="plus" size={15} color={c.primary} />
                <Text style={[styles.addMixedText, { color: c.primary }]}>Add Split</Text>
              </Pressable>
              <View style={styles.remainingBox}>
                <Text style={[styles.remainingLabel, { color: c.textSecondary }]}>Remaining</Text>
                <Text
                  style={[
                    styles.remainingValue,
                    { color: Math.abs(mixedRemaining) < 0.001 ? c.success : mixedRemaining > 0 ? c.warningText : c.error },
                  ]}
                >
                  {formatMoney(mixedRemaining)}
                </Text>
              </View>
            </View>
          </Card>
        ) : null}

        <View style={styles.footerActions}>
          <Button title={processing ? 'Processing…' : 'Complete Sale'} onPress={completeSale} loading={processing} />
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  dueCard: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  dueLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  dueValue: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.8,
    marginTop: 6,
  },
  dueSub: {
    fontSize: 12.5,
    marginTop: 6,
  },
  section: {
    fontSize: 15,
    fontWeight: '800',
    marginTop: 20,
    marginBottom: 10,
  },
  methodRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  panel: {
    marginTop: 14,
  },
  quickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  changeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    padding: 13,
    marginTop: 12,
  },
  changeLabel: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  changeValue: {
    fontSize: 18,
    fontWeight: '800',
  },
  note: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  mixedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  spacer18: {
    width: 18,
  },
  mixedMethod: {
    flex: 1,
  },
  mixedMethodInput: {
    borderWidth: 1.5,
    borderRadius: 10,
    height: 46,
    paddingHorizontal: 12,
    fontSize: 13.5,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  mixedAmount: {
    width: 120,
    borderWidth: 1.5,
    borderRadius: 10,
    height: 46,
    paddingHorizontal: 12,
    fontSize: 14,
    textAlign: 'right',
  },
  mixedActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  addMixed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 14,
  },
  addMixedText: {
    fontSize: 13,
    fontWeight: '700',
  },
  remainingBox: {
    alignItems: 'flex-end',
  },
  remainingLabel: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  remainingValue: {
    fontSize: 16,
    fontWeight: '800',
  },
  footerActions: {
    marginTop: 24,
  },
});
