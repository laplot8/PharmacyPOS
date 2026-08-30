import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Avatar } from '../../components/Avatar';
import { SearchInput } from '../../components/SearchInput';
import { FAB } from '../../components/FAB';
import { EmptyState } from '../../components/EmptyState';
import { CustomerFormModal } from './CustomerFormModal';
import { MainStackParamList } from '../../navigation/types';
import { customers, sales, unreadCount } from '../../data/store';
import { formatMoney, timeAgo } from '../../utils/format';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const CustomerListScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const [query, setQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return customers
      .filter((cu) => !q || cu.name.toLowerCase().includes(q) || cu.phone.includes(q))
      .map((cu) => {
        const purchasesFor = sales.filter((s) => s.customerId === cu.id);
        return {
          customer: cu,
          purchases: purchasesFor.length,
          spent: purchasesFor.reduce((s, x) => s + x.total, 0),
          lastVisit: purchasesFor[0]?.at,
        };
      });
  }, [query]);

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader
        title="Customers"
        subtitle={`${customers.length} registered customers`}
        bellCount={unreadCount()}
        onBellPress={() => navigation.navigate('Notifications')}
      />
      <View style={styles.controls}>
        <SearchInput value={query} onChangeText={setQuery} placeholder="Search name or phone..." />
      </View>
      <FlatList
        data={rows}
        keyExtractor={(r) => r.customer.id}
        contentContainerStyle={styles.list}
        renderItem={({ item: r }) => (
          <Pressable onPress={() => navigation.navigate('CustomerProfile', { id: r.customer.id })} accessibilityRole="button">
            <Card style={styles.row}>
              <Avatar name={r.customer.name} size={42} tone={r.customer.loyaltyPoints > 300 ? 'warning' : 'primary'} />
              <View style={styles.rowTexts}>
                <Text style={[styles.rowTitle, { color: c.text }]} numberOfLines={1}>{r.customer.name}</Text>
                <Text style={[styles.rowSub, { color: c.textSecondary }]} numberOfLines={1}>
                  {r.customer.phone} · {r.purchases} sales{r.lastVisit ? ` · ${timeAgo(r.lastVisit)}` : ''}
                </Text>
              </View>
              <View style={styles.rowRight}>
                <Text style={[styles.spent, { color: c.primaryDark }]}>{formatMoney(r.spent, 0)}</Text>
                <Text style={[styles.points, { color: c.textSecondary }]}>{r.customer.loyaltyPoints} pts</Text>
              </View>
            </Card>
          </Pressable>
        )}
        ListEmptyComponent={
          <EmptyState icon="users" title="No customers found" message="Try a different name or number." />
        }
      />
      <FAB
        icon="user"
        label="Add"
        onPress={() => setFormOpen(true)}
      />
      <CustomerFormModal visible={formOpen} onClose={() => setFormOpen(false)} />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  controls: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  list: {
    padding: 16,
    paddingBottom: 110,
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
  },
  rowTexts: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  rowSub: {
    fontSize: 12,
    marginTop: 2,
  },
  rowRight: {
    alignItems: 'flex-end',
  },
  spent: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  points: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
});
