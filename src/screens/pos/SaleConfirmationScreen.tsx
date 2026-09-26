import React from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { MainStackParamList } from '../../navigation/types';
import { formatMoney, formatDateTime } from '../../utils/format';
import { EmptyState } from '../../components/EmptyState';
import { useApiOnce } from '../../api/hooks';
import { getSale } from '../../api/sales.api';

type Nav = NativeStackNavigationProp<MainStackParamList>;

const METHOD_LABEL: Record<string, string> = {
  cash: 'Cash',
  card: 'Card',
  bank: 'Bank Transfer',
  wallet: 'Mobile Wallet',
};

export const SaleConfirmationScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<MainStackParamList, 'SaleConfirmation'>>();
  const { data: sale, loading, error } = useApiOnce(() => getSale(route.params.saleId), [route.params.saleId]);

  if (loading) {
    return (
      <View style={[styles.flex, styles.center, { backgroundColor: c.background }]}>
        <ActivityIndicator color={c.primary} />
      </View>
    );
  }

  if (!sale || error) {
    return (
      <View style={[styles.flex, { backgroundColor: c.background }]}>
        <EmptyState icon="alert-circle" title={error ?? 'Sale not found'} onAction={() => navigation.goBack()} actionLabel="Go back" />
      </View>
    );
  }

  const startNewSale = () => {
    navigation.popToTop();
    navigation.navigate('POS');
  };

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={[styles.checkWrap, { backgroundColor: c.successLight }]}>
          <Icon name="check-circle" size={64} color={c.success} />
        </View>
        <Text style={[styles.title, { color: c.text }]}>Sale Completed</Text>
        <Text style={[styles.subtitle, { color: c.textSecondary }]}>
          {sale.invoiceNo} · {formatDateTime(sale.at)}
        </Text>

        <Card style={styles.card}>
          <View style={styles.row}>
            <Text style={[styles.label, { color: c.textSecondary }]}>Total Charged</Text>
            <Text style={[styles.totalValue, { color: c.primaryDark }]}>{formatMoney(sale.total)}</Text>
          </View>
          {sale.payments.map((p, i) => (
            <View key={i} style={styles.row}>
              <Text style={[styles.label, { color: c.textSecondary }]}>
                {METHOD_LABEL[p.method] ?? p.method}
                {p.reference ? ` · ${p.reference}` : ''}
              </Text>
              <Text style={[styles.value, { color: c.text }]}>{formatMoney(p.amount)}</Text>
            </View>
          ))}
          {sale.payments.some((p) => (p.change ?? 0) > 0) ? (
            <View style={[styles.row, styles.lastRow]}>
              <Text style={[styles.label, { color: c.textSecondary }]}>Change Returned</Text>
              <Text style={[styles.value, { color: c.warningText }]}>
                {formatMoney(sale.payments.reduce((s, p) => s + (p.change ?? 0), 0))}
              </Text>
            </View>
          ) : null}
          {sale.customerName ? (
            <View style={[styles.row, styles.lastRow]}>
              <Text style={[styles.label, { color: c.textSecondary }]}>Customer</Text>
              <Text style={[styles.value, { color: c.text }]}>{sale.customerName}</Text>
            </View>
          ) : null}
        </Card>

        <View style={styles.actions}>
          <Button title="View Receipt" onPress={() => navigation.navigate('Receipt', { saleId: sale.id })} />
          <Button title="Start New Sale" variant="outline" onPress={startNewSale} />
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  checkWrap: {
    width: 104,
    height: 104,
    borderRadius: 52,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginTop: 40,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
    textAlign: 'center',
    marginTop: 18,
  },
  subtitle: {
    fontSize: 13.5,
    textAlign: 'center',
    marginTop: 5,
  },
  card: {
    marginTop: 26,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(226, 232, 240, 0.7)',
  },
  lastRow: {
    borderBottomWidth: 0,
  },
  label: {
    fontSize: 13.5,
  },
  value: {
    fontSize: 14,
    fontWeight: '700',
  },
  totalValue: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  actions: {
    marginTop: 26,
    gap: 10,
  },
});
