import React from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { StatusPill } from '../../components/StatusPill';
import { ProgressBar } from '../../components/ProgressBar';
import { EmptyState } from '../../components/EmptyState';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { MainStackParamList } from '../../navigation/types';
import { lowStockMedicines, stockOf, unreadCount } from '../../data/store';
import { formatMoney } from '../../utils/format';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const LowStockScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const items = lowStockMedicines();
  const reorderCost = items.reduce((s, m) => s + Math.max(m.minStockLevel * 2 - stockOf(m.id), 0) * m.purchasePrice, 0);

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader
        title="Low Stock"
        subtitle={`${items.length} items at or below minimum`}
        onBack={() => navigation.goBack()}
        bellCount={unreadCount()}
        onBellPress={() => navigation.navigate('Notifications')}
      />
      <FlatList
        data={items}
        keyExtractor={(m) => m.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          items.length > 0 ? (
            <Pressable onPress={() => navigation.navigate('NewPurchase', { fromLowStock: true })} accessibilityRole="button">
              <View style={[styles.reorderCard, { backgroundColor: c.primary }]}>
                <View style={styles.reorderTexts}>
                  <Text style={styles.reorderTitle}>Create Reorder Purchase</Text>
                  <Text style={styles.reorderSub}>
                    Est. restock cost {formatMoney(reorderCost, 0)} for {items.length} items
                  </Text>
                </View>
                <Icon name="arrow-right" size={20} color="#FFFFFF" />
              </View>
            </Pressable>
          ) : undefined
        }
        renderItem={({ item: m }) => {
          const stock = stockOf(m.id);
          const suggested = Math.max(m.minStockLevel * 2 - stock, 0);
          return (
            <Card style={styles.row}>
              <View style={styles.rowTop}>
                <View style={styles.rowTexts}>
                  <Text style={[styles.rowTitle, { color: c.text }]} numberOfLines={1}>{m.name}</Text>
                  <Text style={[styles.rowSub, { color: c.textSecondary }]} numberOfLines={1}>
                    {m.generic} · {m.strength}
                  </Text>
                </View>
                {stock <= 0 ? (
                  <StatusPill status="error" label="Out of stock" />
                ) : (
                  <StatusPill status="warning" label={`${stock} left`} />
                )}
              </View>
              <View style={styles.progressWrap}>
                <ProgressBar value={m.minStockLevel > 0 ? Math.min(1, stock / (m.minStockLevel * 2)) : 0} />
              </View>
              <View style={styles.rowBottom}>
                <Text style={[styles.metaText, { color: c.textSecondary }]}>
                  Min {m.minStockLevel} · In stock {stock}
                </Text>
                <Text style={[styles.suggestText, { color: c.primaryDark }]}>Reorder {suggested} units</Text>
              </View>
            </Card>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            icon="check-circle"
            title="All stocked up"
            message="No medicines are below their minimum stock level."
          />
        }
        ListFooterComponent={
          items.length > 0 ? (
            <Button
              title="Open Purchase Order"
              variant="outline"
              onPress={() => navigation.navigate('NewPurchase', { fromLowStock: true })}
              style={styles.footerBtn}
            />
          ) : undefined
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: {
    padding: 16,
    paddingBottom: 40,
    gap: 10,
  },
  reorderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 15,
    padding: 15,
    marginBottom: 6,
  },
  reorderTexts: {
    flex: 1,
  },
  reorderTitle: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '800',
  },
  reorderSub: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 12,
    marginTop: 3,
  },
  row: {
    padding: 14,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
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
  progressWrap: {
    marginTop: 12,
  },
  rowBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 9,
  },
  metaText: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  suggestText: {
    fontSize: 12,
    fontWeight: '700',
  },
  footerBtn: {
    marginTop: 6,
  },
});
