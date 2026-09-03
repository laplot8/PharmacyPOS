import React, { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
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
import { useApi } from '../../api/hooks';
import { listCustomers } from '../../api/customers.api';
import { listNotifications } from '../../api/notifications.api';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const CustomerListScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const [query, setQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);

  const { data, loading, error, reload } = useApi(async () => {
    const [customers, notifs] = await Promise.all([listCustomers(query.trim() || undefined), listNotifications(true)]);
    return { customers, unread: notifs.unreadCount };
  }, [query]);

  const customers = data?.customers ?? [];

  if (loading && !data) {
    return (
      <View style={[styles.flex, styles.center, { backgroundColor: c.background }]}>
        <ActivityIndicator color={c.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader
        title="Customers"
        subtitle={`${customers.length} registered customers`}
        bellCount={data?.unread ?? 0}
        onBellPress={() => navigation.navigate('Notifications')}
      />
      <View style={styles.controls}>
        <SearchInput value={query} onChangeText={setQuery} placeholder="Search name or phone..." />
      </View>
      {error && !data ? (
        <EmptyState
          icon="alert-circle"
          title="Couldn't load customers"
          message={error}
          actionLabel="Retry"
          onAction={reload}
        />
      ) : (
        <FlatList
          data={customers}
          keyExtractor={(cu) => cu.id}
          contentContainerStyle={styles.list}
          renderItem={({ item: cu }) => (
            <Pressable onPress={() => navigation.navigate('CustomerProfile', { id: cu.id })} accessibilityRole="button">
              <Card style={styles.row}>
                <Avatar name={cu.name} size={42} tone={cu.loyaltyPoints > 300 ? 'warning' : 'primary'} />
                <View style={styles.rowTexts}>
                  <Text style={[styles.rowTitle, { color: c.text }]} numberOfLines={1}>{cu.name}</Text>
                  <Text style={[styles.rowSub, { color: c.textSecondary }]} numberOfLines={1}>{cu.phone}</Text>
                </View>
                <View style={styles.rowRight}>
                  <Text style={[styles.points, { color: c.textSecondary }]}>{cu.loyaltyPoints} pts</Text>
                </View>
              </Card>
            </Pressable>
          )}
          ListEmptyComponent={
            <EmptyState icon="users" title="No customers found" message="Try a different name or number." />
          }
        />
      )}
      <FAB
        icon="user"
        label="Add"
        onPress={() => setFormOpen(true)}
      />
      <CustomerFormModal visible={formOpen} onClose={() => setFormOpen(false)} onSaved={() => reload()} />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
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
  points: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
});
