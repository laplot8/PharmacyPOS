import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { DataRow } from '../../components/DataRow';
import { StatusPill } from '../../components/StatusPill';
import { SectionHeader } from '../../components/SectionHeader';
import { BarcodeSvg } from '../../components/BarcodeSvg';
import { MainStackParamList } from '../../navigation/types';
import { formatDateTime, formatMoney } from '../../utils/format';
import { SaleStatus } from '../../types';
import { EmptyState } from '../../components/EmptyState';
import { useApi } from '../../api/hooks';
import { getSale } from '../../api/sales.api';
import { getPharmacyInfo } from '../../api/settings.api';

type Nav = NativeStackNavigationProp<MainStackParamList>;

const TONE: Record<SaleStatus, 'success' | 'warning' | 'error'> = {
  completed: 'success',
  'partial-refund': 'warning',
  refunded: 'error',
};

const METHOD_LABEL: Record<string, string> = {
  cash: 'Cash',
  card: 'Card',
  bank: 'Bank Transfer',
  wallet: 'Mobile Wallet',
};

export const SaleDetailScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<MainStackParamList, 'SaleDetail'>>();

  const { data, loading, error, reload } = useApi(async () => {
    const [sale, pharmacy] = await Promise.all([getSale(route.params.id), getPharmacyInfo()]);
    return { sale, pharmacy };
  }, [route.params.id]);

  if (loading && !data) {
    return (
      <View style={[styles.flex, styles.center, { backgroundColor: c.background }]}>
        <ActivityIndicator color={c.primary} />
      </View>
    );
  }

  if (!data || error) {
    return (
      <View style={[styles.flex, { backgroundColor: c.background }]}>
        <AppHeader title="Sale" onBack={() => navigation.goBack()} />
        <EmptyState
          icon="alert-circle"
          title={error ? "Couldn't load sale" : 'Sale not found'}
          message={error ?? undefined}
          onAction={error ? reload : () => navigation.goBack()}
          actionLabel={error ? 'Retry' : 'Go back'}
        />
      </View>
    );
  }

  const { sale, pharmacy } = data;

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader
        title={sale.invoiceNo}
        subtitle={sale.customerName ?? 'Walk-in customer'}
        onBack={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Card style={styles.card}>
          <View style={styles.statusRow}>
            <StatusPill status={TONE[sale.status]} label={sale.status === 'completed' ? 'COMPLETED' : sale.status === 'refunded' ? 'REFUNDED' : 'PARTIAL REFUND'} withDot={false} />
            <Text style={[styles.totalText, { color: c.primaryDark }]}>{formatMoney(sale.total)}</Text>
          </View>
          <DataRow label="Date & Time" value={formatDateTime(sale.at)} />
          <DataRow label="Cashier" value={sale.cashierName} />
          <DataRow label="Customer" value={sale.customerName ?? 'Walk-in'} />
        </Card>

        <Card style={styles.card}>
          <SectionHeader title={`Items (${sale.items.length})`} />
          {sale.items.map((item, i) => (
            <View key={i} style={styles.itemRow}>
              <View style={styles.itemTexts}>
                <Text style={[styles.itemName, { color: c.text }]} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={[styles.itemSub, { color: c.textSecondary }]} numberOfLines={1}>
                  {item.qty} × {formatMoney(item.unitPrice)}
                </Text>
              </View>
              <Text style={[styles.itemTotal, { color: c.text }]}>{formatMoney(item.qty * item.unitPrice)}</Text>
            </View>
          ))}
          <View style={styles.totals}>
            <DataRow label="Subtotal" value={formatMoney(sale.subtotal)} />
            {sale.discount > 0 ? <DataRow label="Discount" value={`- ${formatMoney(sale.discount)}`} valueColor={c.error} /> : null}
            {sale.tax > 0 ? <DataRow label="Tax" value={formatMoney(sale.tax)} /> : null}
            <DataRow label="Total" value={formatMoney(sale.total)} valueColor={c.primaryDark} valueWeight="800" />
          </View>
        </Card>

        <Card style={styles.card}>
          <SectionHeader title="Payments" />
          {sale.payments.map((p, i) => (
            <DataRow
              key={i}
              label={`${METHOD_LABEL[p.method] ?? p.method}${p.reference ? ` · ${p.reference}` : ''}`}
              value={formatMoney(p.amount)}
            />
          ))}
          {sale.payments.some((p) => (p.change ?? 0) > 0) ? (
            <DataRow
              label="Change Returned"
              value={formatMoney(sale.payments.reduce((s, p) => s + (p.change ?? 0), 0))}
            />
          ) : null}
        </Card>

        <View style={styles.actions}>
          <Pressable
            style={[styles.receiptBtn, { borderColor: c.border, backgroundColor: c.surface }]}
            onPress={() => navigation.navigate('Receipt', { saleId: sale.id })}
            accessibilityRole="button"
          >
            <Text style={[styles.receiptBtnText, { color: c.primary }]}>View Original Receipt</Text>
          </Pressable>
          {sale.status === 'completed' ? (
            <Pressable
              style={[styles.receiptBtn, { borderColor: c.border, backgroundColor: c.surface }]}
              onPress={() => navigation.navigate('SaleReturn', { saleId: sale.id })}
              accessibilityRole="button"
            >
              <Text style={[styles.receiptBtnText, { color: c.primary }]}>Return Items from this Sale</Text>
            </Pressable>
          ) : null}
          <Text style={[styles.barcodeHint, { color: c.textDisabled }]}>
            {pharmacy.name} · {sale.invoiceNo}
          </Text>
          <BarcodeSvg value={sale.invoiceNo.replace(/\D/g, '')} height={44} />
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
    gap: 14,
  },
  card: {
    padding: 16,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  totalText: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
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
  },
  totals: {
    marginTop: 6,
  },
  actions: {
    gap: 10,
  },
  receiptBtn: {
    borderWidth: 1.5,
    borderRadius: 13,
    paddingVertical: 13,
    alignItems: 'center',
  },
  receiptBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  barcodeHint: {
    textAlign: 'center',
    fontSize: 11,
    marginTop: 10,
    marginBottom: 4,
  },
});
