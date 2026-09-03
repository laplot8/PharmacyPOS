import React, { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Icon } from '../../components/Icon';
import { Chip } from '../../components/Chip';
import { SearchInput } from '../../components/SearchInput';
import { StatusPill } from '../../components/StatusPill';
import { EmptyState } from '../../components/EmptyState';
import { FAB } from '../../components/FAB';
import { useAuth } from '../../auth/AuthContext';
import { MainStackParamList } from '../../navigation/types';
import { formatMoney } from '../../utils/format';
import { useApi } from '../../api/hooks';
import { listMedicines } from '../../api/medicines.api';
import { categoriesApi } from '../../api/catalog.api';
import { getInventoryOverview } from '../../api/inventory.api';
import { listNotifications } from '../../api/notifications.api';

type Nav = NativeStackNavigationProp<MainStackParamList>;

async function loadMedicineList() {
  const [{ items: medicines }, categories, overview, notifs] = await Promise.all([
    listMedicines({ isActive: true, limit: 200 }),
    categoriesApi.list(),
    getInventoryOverview(),
    listNotifications(true),
  ]);
  const stockMap = new Map(overview.map((r) => [r.medicineId, r.totalStock]));
  return { medicines, categories, stockMap, unread: notifs.unreadCount };
}

export const MedicineListScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState('all');

  const { data, loading, error, reload } = useApi(loadMedicineList);

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.medicines
      .filter((m) => {
        const matchesCat = categoryId === 'all' || m.categoryId === categoryId;
        const matchesQuery = !q || m.name.toLowerCase().includes(q) || m.generic.toLowerCase().includes(q);
        return matchesCat && matchesQuery;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [data, query, categoryId]);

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
        title="Medicines"
        subtitle={data ? `${data.medicines.length} products in catalog` : undefined}
        bellCount={data?.unread ?? 0}
        onBellPress={() => navigation.navigate('Notifications')}
      />
      <View style={styles.controls}>
        <SearchInput value={query} onChangeText={setQuery} placeholder="Search name or generic..." />
        <View style={styles.chips}>
          <Chip label="All" selected={categoryId === 'all'} onPress={() => setCategoryId('all')} />
          {data?.categories.map((cat) => (
            <Chip key={cat.id} label={cat.name} selected={categoryId === cat.id} onPress={() => setCategoryId(cat.id)} />
          ))}
        </View>
      </View>

      {error && !data ? (
        <EmptyState
          icon="alert-circle"
          title="Couldn't load medicines"
          message={error}
          actionLabel="Retry"
          onAction={reload}
        />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const stock = data?.stockMap.get(item.id) ?? 0;
            const stockPill =
              stock <= 0 ? (
                <StatusPill status="error" label="Out" />
              ) : stock <= item.minStockLevel ? (
                <StatusPill status="warning" label={`${stock} low`} />
              ) : (
                <StatusPill status="success" label={`${stock}`} />
              );
            return (
              <Pressable
                onPress={() => navigation.navigate('MedicineDetail', { id: item.id })}
                accessibilityRole="button"
              >
                <Card style={styles.row}>
                  <View style={[styles.rowIcon, { backgroundColor: c.primaryLight }]}>
                    <Icon name="pharmacy" size={19} color={c.primary} />
                  </View>
                  <View style={styles.rowTexts}>
                    <View style={styles.nameRow}>
                      <Text style={[styles.name, { color: c.text }]} numberOfLines={1}>{item.name}</Text>
                      {item.requiresRx ? <StatusPill status="info" label="Rx" withDot={false} /> : null}
                    </View>
                    <Text style={[styles.sub, { color: c.textSecondary }]} numberOfLines={1}>
                      {item.generic} · {item.strength} · {item.form}
                    </Text>
                  </View>
                  <View style={styles.rowRight}>
                    <Text style={[styles.price, { color: c.primaryDark }]}>{formatMoney(item.salePrice)}</Text>
                    {stockPill}
                  </View>
                </Card>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <EmptyState icon="pharmacy" title="No matches" message="No medicines match your search." />
          }
        />
      )}

      {user?.role === 'admin' ? (
        <FAB onPress={() => navigation.navigate('MedicineForm', {})} label="Add" />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  controls: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 10,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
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
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTexts: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  name: {
    fontSize: 14.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  sub: {
    fontSize: 12,
    marginTop: 2,
  },
  rowRight: {
    alignItems: 'flex-end',
    gap: 5,
  },
  price: {
    fontSize: 14,
    fontWeight: '800',
  },
  empty: {
    textAlign: 'center',
    paddingVertical: 32,
    fontSize: 14,
  },
});
