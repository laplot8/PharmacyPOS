import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Icon, IconName } from '../../components/Icon';
import { BarcodeSvg } from '../../components/BarcodeSvg';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';
import { formatDateTime, formatMoney } from '../../utils/format';
import { EmptyState } from '../../components/EmptyState';
import { useApiOnce } from '../../api/hooks';
import { getSaleReceipt } from '../../api/sales.api';

type Nav = NativeStackNavigationProp<MainStackParamList>;

const METHOD_LABEL: Record<string, string> = {
  cash: 'Cash',
  card: 'Card',
  bank: 'Bank',
  wallet: 'Wallet',
};

function personName(x?: { _id: string; name: string } | string): string | undefined {
  if (!x) return undefined;
  return typeof x === 'string' ? undefined : x.name;
}

export const ReceiptScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<MainStackParamList, 'Receipt'>>();
  const toast = useToast();
  const { data: receipt, loading, error } = useApiOnce(() => getSaleReceipt(route.params.saleId), [route.params.saleId]);

  const demoAction = (label: string) => toast.show(`${label} is not available in this build`, 'info');

  if (loading) {
    return (
      <View style={[styles.flex, styles.center, { backgroundColor: c.background }]}>
        <ActivityIndicator color={c.primary} />
      </View>
    );
  }

  if (!receipt || error) {
    return (
      <View style={[styles.flex, { backgroundColor: c.background }]}>
        <AppHeader title="Receipt" onBack={() => navigation.goBack()} />
        <EmptyState icon="alert-circle" title={error ?? 'Sale not found'} onAction={() => navigation.goBack()} actionLabel="Go back" />
      </View>
    );
  }

  const actions: { label: string; icon: IconName }[] = [
    { label: 'Print', icon: 'print' },
    { label: 'Share', icon: 'share' },
    { label: 'Email', icon: 'mail' },
  ];

  const changeAmount = receipt.amountPaid - receipt.grandTotal;

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title="Invoice / Receipt" subtitle={receipt.invoiceNo} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Card style={styles.receipt}>
          <View style={styles.pharmacyRow}>
            <View style={[styles.logoBadge, { backgroundColor: c.primary }]}>
              <Icon name="pharmacy" size={20} color={c.textOnPrimary} />
            </View>
            <View style={styles.pharmacyTexts}>
              <Text style={[styles.pharmacyName, { color: c.text }]}>{receipt.pharmacy.name}</Text>
              {receipt.pharmacy.address ? (
                <Text style={[styles.pharmacyMeta, { color: c.textSecondary }]} numberOfLines={2}>
                  {receipt.pharmacy.address}
                </Text>
              ) : null}
              {receipt.pharmacy.phone ? (
                <Text style={[styles.pharmacyMeta, { color: c.textSecondary }]}>{receipt.pharmacy.phone}</Text>
              ) : null}
            </View>
          </View>

          <View style={[styles.divider, { borderBottomColor: c.divider }]} />

          <View style={styles.metaGrid}>
            <View style={styles.metaItem}>
              <Text style={[styles.metaLabel, { color: c.textSecondary }]}>Invoice</Text>
              <Text style={[styles.metaValue, { color: c.text }]}>{receipt.invoiceNo}</Text>
            </View>
            <View style={styles.metaItem}>
              <Text style={[styles.metaLabel, { color: c.textSecondary }]}>Date</Text>
              <Text style={[styles.metaValue, { color: c.text }]}>{formatDateTime(receipt.date)}</Text>
            </View>
            <View style={styles.metaItem}>
              <Text style={[styles.metaLabel, { color: c.textSecondary }]}>Cashier</Text>
              <Text style={[styles.metaValue, { color: c.text }]}>{personName(receipt.cashier) ?? '—'}</Text>
            </View>
            <View style={styles.metaItem}>
              <Text style={[styles.metaLabel, { color: c.textSecondary }]}>Customer</Text>
              <Text style={[styles.metaValue, { color: c.text }]}>{personName(receipt.customer) ?? 'Walk-in'}</Text>
            </View>
          </View>

          <View style={[styles.divider, { borderBottomColor: c.divider }]} />

          <View style={styles.tableHeader}>
            <Text style={[styles.colItem, styles.tableHeadText, { color: c.textSecondary }]}>Item</Text>
            <Text style={[styles.colQty, styles.tableHeadText, { color: c.textSecondary }]}>Qty</Text>
            <Text style={[styles.colPrice, styles.tableHeadText, { color: c.textSecondary }]}>Price</Text>
            <Text style={[styles.colTotal, styles.tableHeadText, { color: c.textSecondary }]}>Total</Text>
          </View>
          {receipt.items.map((item, i) => (
            <View key={i} style={styles.tableRow}>
              <View style={styles.colItem}>
                <Text style={[styles.itemName, { color: c.text }]} numberOfLines={1}>
                  {item.name}
                </Text>
              </View>
              <Text style={[styles.colQty, styles.cell, { color: c.text }]}>{item.quantity}</Text>
              <Text style={[styles.colPrice, styles.cell, { color: c.text }]}>{formatMoney(item.unitPrice)}</Text>
              <Text style={[styles.colTotal, styles.cell, styles.cellBold]}>
                {formatMoney(item.lineTotal)}
              </Text>
            </View>
          ))}

          <View style={[styles.divider, { borderBottomColor: c.divider }]} />

          <View style={styles.totals}>
            <View style={styles.totalRow}>
              <Text style={[styles.totalLabel, { color: c.textSecondary }]}>Subtotal</Text>
              <Text style={[styles.totalValue, { color: c.text }]}>{formatMoney(receipt.subtotal)}</Text>
            </View>
            {receipt.discountTotal > 0 ? (
              <View style={styles.totalRow}>
                <Text style={[styles.totalLabel, { color: c.textSecondary }]}>Discount</Text>
                <Text style={[styles.totalValue, { color: c.error }]}>- {formatMoney(receipt.discountTotal)}</Text>
              </View>
            ) : null}
            <View style={styles.totalRow}>
              <Text style={[styles.totalLabel, { color: c.textSecondary }]}>Tax</Text>
              <Text style={[styles.totalValue, { color: c.text }]}>{formatMoney(receipt.taxTotal)}</Text>
            </View>
            <View style={[styles.totalRow, styles.grandTotal]}>
              <Text style={[styles.grandLabel, { color: c.text }]}>Total</Text>
              <Text style={[styles.grandValue, { color: c.primaryDark }]}>{formatMoney(receipt.grandTotal)}</Text>
            </View>
            {receipt.payments.map((p, i) => (
              <View key={i} style={styles.totalRow}>
                <Text style={[styles.totalLabel, { color: c.textSecondary }]}>
                  Paid ({METHOD_LABEL[p.method] ?? p.method}{p.reference ? ` · ${p.reference}` : ''})
                </Text>
                <Text style={[styles.totalValue, { color: c.text }]}>{formatMoney(p.amount)}</Text>
              </View>
            ))}
            {changeAmount > 0 ? (
              <View style={styles.totalRow}>
                <Text style={[styles.totalLabel, { color: c.textSecondary }]}>Change</Text>
                <Text style={[styles.totalValue, { color: c.text }]}>{formatMoney(changeAmount)}</Text>
              </View>
            ) : null}
          </View>

          <View style={[styles.divider, { borderBottomColor: c.divider }]} />

          <View style={styles.barcodeWrap}>
            <BarcodeSvg value={receipt.invoiceNo.replace(/\D/g, '')} height={54} />
          </View>
          {receipt.pharmacy.footerNote ? (
            <Text style={[styles.footer, { color: c.textSecondary }]}>{receipt.pharmacy.footerNote}</Text>
          ) : null}
        </Card>

        <View style={styles.actions}>
          {actions.map((a) => (
            <Pressable
              key={a.label}
              style={({ pressed }) => [
                styles.actionBtn,
                { backgroundColor: c.surface, borderColor: c.border, opacity: pressed ? 0.7 : 1 },
              ]}
              onPress={() => demoAction(a.label)}
              accessibilityRole="button"
              accessibilityLabel={a.label}
            >
              <Icon name={a.icon} size={18} color={c.primary} />
              <Text style={[styles.actionText, { color: c.text }]}>{a.label}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  receipt: {
    padding: 18,
  },
  pharmacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoBadge: {
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pharmacyTexts: {
    flex: 1,
  },
  pharmacyName: {
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  pharmacyMeta: {
    fontSize: 10.5,
    marginTop: 2,
    lineHeight: 14,
  },
  divider: {
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    marginVertical: 13,
  },
  metaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metaItem: {
    width: '48%',
  },
  metaLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  metaValue: {
    fontSize: 12.5,
    fontWeight: '600',
    marginTop: 2,
  },
  tableHeader: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  tableHeadText: {
    fontSize: 10.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
  },
  colItem: {
    flex: 1,
    paddingRight: 6,
  },
  colQty: { width: 30, textAlign: 'center' },
  colPrice: { width: 74, textAlign: 'right' },
  colTotal: { width: 84, textAlign: 'right' },
  cell: {
    fontSize: 12.5,
  },
  cellBold: {
    fontWeight: '700',
  },
  itemName: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  totals: {
    gap: 2,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  totalLabel: {
    fontSize: 12.5,
  },
  totalValue: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  grandTotal: {
    paddingTop: 8,
    paddingBottom: 4,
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
  barcodeWrap: {
    alignItems: 'center',
  },
  footer: {
    textAlign: 'center',
    fontSize: 11.5,
    marginTop: 10,
    fontStyle: 'italic',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderWidth: 1.5,
    borderRadius: 13,
    paddingVertical: 12,
  },
  actionText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
});
