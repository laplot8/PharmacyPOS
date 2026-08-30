import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { SearchInput } from '../../components/SearchInput';
import { StatusPill } from '../../components/StatusPill';
import { FAB } from '../../components/FAB';
import { EmptyState } from '../../components/EmptyState';
import { useAuth } from '../../auth/AuthContext';
import { MainStackParamList } from '../../navigation/types';
import { purchases, suppliers, unreadCount } from '../../data/store';
import { formatMoney } from '../../utils/format';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const SupplierListScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const { user } = useAuth();
  const [query, setQuery] = useState('');

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return suppliers
      .filter((s) => !q || s.name.toLowerCase().includes(q) || s.contactPerson.toLowerCase().includes(q))
      .sort((a, b) => b.outstanding - a.outstanding);
  }, [query]);

  const totalDue = suppliers.reduce((s, x) => s + x.outstanding, 0);

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader
        title="Suppliers"
        subtitle={`${suppliers.length} suppliers · ${formatMoney(totalDue, 0)} payable`}
        bellCount={unreadCount()}
        onBellPress={() => navigation.navigate('Notifications')}
      />
      <View style={styles.controls}>
        <SearchInput value={query} onChangeText={setQuery} placeholder="Search supplier or contact person..." />
      </View>
      <FlatList
        data={rows}
        keyExtractor={(s) => s.id}
        contentContainerStyle={styles.list}
        renderItem={({ item: s }) => {
          const orderCount = purchases.filter((p) => p.supplierId === s.id).length;
          return (
            <Pressable onPress={() => navigation.navigate('SupplierProfile', { id: s.id })} accessibilityRole="button">
              <Card style={styles.row}>
                <View style={[styles.rowIcon, { backgroundColor: c.primaryLight }]}>
                  <Text style={[styles.rowIconText, { color: c.primaryDark }]}>{s.name.slice(0, 2).toUpperCase()}</Text>
                </View>
                <View style={styles.rowTexts}>
                  <Text style={[styles.rowTitle, { color: c.text }]} numberOfLines={1}>{s.name}</Text>
                  <Text style={[styles.rowSub, { color: c.textSecondary }]} numberOfLines={1}>
                    {s.contactPerson} · {s.phone} · {orderCount} POs
                  </Text>
                </View>
                {s.outstanding > 0 ? (
                  <StatusPill status="error" label={`Due ${formatMoney(s.outstanding, 0)}`} />
                ) : (
                  <StatusPill status="success" label="Clear" />
                )}
              </Card>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <EmptyState icon="store" title="No suppliers found" message="Add your first supplier to start purchasing." />
        }
      />
      {user?.role === 'admin' ? (
        <FAB onPress={() => navigation.navigate('SupplierForm', {})} label="Add" />
      ) : null}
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
  rowIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowIconText: {
    fontSize: 14,
    fontWeight: '800',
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
});
