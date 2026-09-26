import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Icon } from '../../components/Icon';
import { Chip } from '../../components/Chip';
import { StatusPill } from '../../components/StatusPill';
import { EmptyState } from '../../components/EmptyState';
import { AppModal } from '../../components/AppModal';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';
import { CartLine, Customer, Medicine, Prescription } from '../../types';
import { BatchSelectModal } from './BatchSelectModal';
import { CustomerPickerModal } from './CustomerPickerModal';
import { PrescriptionAttachModal } from './PrescriptionAttachModal';
import { cartUnitCount, computeTotals, lineTotal } from './cart';
import { formatMoney } from '../../utils/format';
import { useApi } from '../../api/hooks';
import { listMedicines, getMedicineByBarcode } from '../../api/medicines.api';
import { ApiError } from '../../api/client';
import { categoriesApi } from '../../api/catalog.api';
import { getInventoryOverview } from '../../api/inventory.api';

type Nav = NativeStackNavigationProp<MainStackParamList>;

async function loadPosCatalog() {
  const [{ items: medicines }, categories, overview] = await Promise.all([
    listMedicines({ isActive: true, limit: 500 }),
    categoriesApi.list(),
    getInventoryOverview(),
  ]);
  const stockMap = new Map(overview.map((r) => [r.medicineId, r.totalStock]));
  return { medicines, categories, stockMap };
}

export const PosHomeScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<MainStackParamList, 'POS'>>();
  const toast = useToast();

  const { data, loading, error, reload } = useApi(loadPosCatalog);
  const medicines = useMemo(() => data?.medicines ?? [], [data?.medicines]);
  const categories = useMemo(() => data?.categories ?? [], [data?.categories]);
  const stockOf = (id: string) => data?.stockMap.get(id) ?? 0;

  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState<string>('all');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [prescription, setPrescription] = useState<Prescription | null>(null);
  const [discount, setDiscount] = useState('');
  const [cartOpen, setCartOpen] = useState(false);

  const [batchMedicine, setBatchMedicine] = useState<Medicine | undefined>();
  const [batchOpen, setBatchOpen] = useState(false);
  const [customerOpen, setCustomerOpen] = useState(false);
  const [rxOpen, setRxOpen] = useState(false);
  const [pendingRxMedicine, setPendingRxMedicine] = useState<Medicine | undefined>();

  const totals = useMemo(
    () => computeTotals(cart, Number(discount) || 0),
    [cart, discount],
  );

  // Plain compute (not useMemo) — matches this codebase's convention for state-derived lists
  // that must reflect fresh data without fighting the exhaustive-deps lint rule (see MEMORY.md).
  const q = query.trim().toLowerCase();
  const filtered = medicines.filter((m) => {
    const matchesCat = categoryId === 'all' || m.categoryId === categoryId;
    const matchesQuery =
      !q ||
      m.name.toLowerCase().includes(q) ||
      m.generic.toLowerCase().includes(q) ||
      (m.barcode ?? '').includes(q);
    return matchesCat && matchesQuery;
  });

  const addToCart = (medicine: Medicine, batchId: string, batchNo: string, qty: number, maxQty: number) => {
    setCart((prev) => {
      const idx = prev.findIndex((l) => l.batchId === batchId);
      if (idx >= 0) {
        const next = [...prev];
        const merged = Math.min(maxQty, next[idx].qty + qty);
        next[idx] = { ...next[idx], qty: merged };
        return next;
      }
      return [
        ...prev,
        {
          medicineId: medicine.id,
          name: medicine.name,
          strength: medicine.strength,
          batchId,
          batchNo,
          unitPrice: medicine.salePrice,
          taxRate: medicine.taxRate,
          maxQty,
          qty,
          requiresRx: medicine.requiresRx,
        },
      ];
    });
    toast.show(`${medicine.name} added to cart`);
  };

  const handleProductPress = useCallback(
    (medicine: Medicine) => {
      if (medicine.requiresRx && !prescription) {
        toast.show('Attach a prescription first for Rx items', 'info');
        setPendingRxMedicine(medicine);
        setRxOpen(true);
        return;
      }
      setBatchMedicine(medicine);
      setBatchOpen(true);
    },
    [prescription, toast],
  );

  const handleBarcodeScanned = useCallback(
    async (code: string) => {
      // First check the already-loaded catalog (instant, no round trip) before hitting the API —
      // covers the common case where the scanned product is already visible in this session's list.
      const cached = medicines.find((m) => m.barcode === code);
      if (cached) {
        handleProductPress(cached);
        return;
      }
      try {
        const medicine = await getMedicineByBarcode(code);
        handleProductPress(medicine);
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) {
          toast.show(`No product found for barcode ${code}`, 'error');
        } else {
          toast.show(e instanceof Error ? e.message : 'Could not look up barcode', 'error');
        }
      }
    },
    [handleProductPress, medicines, toast],
  );

  React.useEffect(() => {
    if (route.params?.scannedBarcode) {
      const code = route.params.scannedBarcode;
      navigation.setParams({ scannedBarcode: undefined });
      handleBarcodeScanned(code);
    }
  }, [handleBarcodeScanned, navigation, route.params?.scannedBarcode]);

  const changeQty = (line: CartLine, delta: number) => {
    setCart((prev) =>
      prev
        .map((l) =>
          l.batchId === line.batchId
            ? { ...l, qty: Math.max(0, Math.min(l.maxQty, l.qty + delta)) }
            : l,
        )
        .filter((l) => l.qty > 0),
    );
  };

  const proceedToPayment = () => {
    if (cart.length === 0) return;
    setCartOpen(false);
    navigation.navigate('Payment', {
      draft: {
        customerId: customer?.id,
        customerName: customer?.name,
        prescriptionId: prescription?.id,
        discount: Number(discount) || 0,
        lines: cart,
      },
    });
  };

  const renderProduct = ({ item }: { item: Medicine }) => {
    const stock = stockOf(item.id);
    const stockPill = stock <= 0 ? (
      <StatusPill status="error" label="Out of stock" />
    ) : stock <= item.minStockLevel ? (
      <StatusPill status="warning" label={`${stock} left`} />
    ) : (
      <Text style={[styles.stockText, { color: c.textSecondary }]}>{stock} in stock</Text>
    );
    return (
      <Pressable style={styles.productCell} onPress={() => handleProductPress(item)} accessibilityRole="button">
        <Card style={stock <= 0 ? [styles.productCard, styles.productSoldOut] : styles.productCard}>
          <View style={styles.productTop}>
            <View style={[styles.productIcon, { backgroundColor: c.primaryLight }]}>
              <Icon name="pharmacy" size={18} color={c.primary} />
            </View>
            {item.requiresRx ? <StatusPill status="info" label="Rx" withDot={false} /> : null}
          </View>
          <Text style={[styles.productName, { color: c.text }]} numberOfLines={1}>{item.name}</Text>
          <Text style={[styles.productGeneric, { color: c.textSecondary }]} numberOfLines={1}>
            {item.generic} · {item.strength}
          </Text>
          <View style={styles.productBottom}>
            <Text style={[styles.productPrice, { color: c.primaryDark }]}>{formatMoney(item.salePrice)}</Text>
            {stockPill}
          </View>
        </Card>
      </Pressable>
    );
  };

  if (loading && !data) {
    return (
      <View style={[styles.flex, styles.center, { backgroundColor: c.background }]}>
        <ActivityIndicator color={c.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title="Point of Sale" subtitle="Tap a product to add it to the cart" />

      <View style={styles.searchRow}>
        <View style={[styles.searchBox, { borderColor: c.border, backgroundColor: c.surface }]}>
          <Icon name="search" size={19} color={c.textSecondary} />
          <TextInput
            style={[styles.searchInput, { color: c.text }]}
            value={query}
            onChangeText={setQuery}
            placeholder="Search medicine, generic or barcode..."
            placeholderTextColor={c.textDisabled}
            returnKeyType="search"
          />
        </View>
        <Pressable
          style={[styles.scanBtn, { backgroundColor: c.primary }]}
          onPress={() => navigation.navigate('BarcodeScanner', { returnScreen: 'POS' })}
          accessibilityRole="button"
          accessibilityLabel="Open barcode scanner"
        >
          <Icon name="scan" size={20} color={c.textOnPrimary} />
        </Pressable>
      </View>

      <View style={styles.chips}>
        <Chip label="All" selected={categoryId === 'all'} onPress={() => setCategoryId('all')} />
        {categories.map((cat) => (
          <Chip
            key={cat.id}
            label={cat.name}
            selected={categoryId === cat.id}
            onPress={() => setCategoryId(cat.id)}
          />
        ))}
      </View>

      {error && !data ? (
        <EmptyState
          icon="alert-circle"
          title="Couldn't load products"
          message={error}
          actionLabel="Retry"
          onAction={reload}
        />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(m) => m.id}
          numColumns={2}
          contentContainerStyle={styles.grid}
          columnWrapperStyle={styles.gridRow}
          renderItem={renderProduct}
          ListEmptyComponent={
            <EmptyState icon="search" title="No matches" message="No medicines match your search or category." />
          }
        />
      )}

      {cart.length > 0 ? (
        <Pressable style={[styles.cartBar, { backgroundColor: c.primaryDark }]} onPress={() => setCartOpen(true)} accessibilityRole="button">
          <View style={[styles.cartCount, { backgroundColor: c.primary }]}>
            <Text style={styles.cartCountText}>{cartUnitCount(cart)}</Text>
          </View>
          <Text style={styles.cartBarText}>View Cart</Text>
          <Text style={styles.cartBarTotal}>{formatMoney(totals.total)}</Text>
        </Pressable>
      ) : null}

      <BatchSelectModal
        visible={batchOpen}
        medicine={batchMedicine}
        onClose={() => setBatchOpen(false)}
        onAdd={(batch, qty) => {
          if (batchMedicine) {
            addToCart(batchMedicine, batch.id, batch.batchNo, qty, batch.quantity);
          }
        }}
      />

      <CustomerPickerModal
        visible={customerOpen}
        onClose={() => setCustomerOpen(false)}
        onSelect={(cu) => setCustomer(cu)}
      />

      <PrescriptionAttachModal
        visible={rxOpen}
        onClose={() => setRxOpen(false)}
        onAttach={(rx) => {
          setPrescription(rx);
          if (rx) {
            toast.show(`Prescription ${rx.id} attached`);
            if (pendingRxMedicine) {
              setBatchMedicine(pendingRxMedicine);
              setBatchOpen(true);
            }
          } else if (pendingRxMedicine) {
            toast.show('Rx items need a prescription before checkout', 'info');
          }
          setPendingRxMedicine(undefined);
        }}
      />

      <AppModal visible={cartOpen} onClose={() => setCartOpen(false)}>
        <View style={styles.cartHeader}>
          <Text style={[styles.cartTitle, { color: c.text }]}>Cart ({cartUnitCount(cart)} items)</Text>
          <Pressable onPress={() => setCartOpen(false)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close cart">
            <Icon name="close" size={20} color={c.textSecondary} />
          </Pressable>
        </View>

        <View style={[styles.cartCustomer, { borderColor: c.border }]}>
          <Pressable style={styles.cartCustomerRow} onPress={() => setCustomerOpen(true)} accessibilityRole="button">
            <Icon name="user" size={17} color={c.primary} />
            <Text style={[styles.cartCustomerText, { color: customer ? c.text : c.textSecondary }]} numberOfLines={1}>
              {customer ? `${customer.name} · ${customer.phone}` : 'Select customer (optional)'}
            </Text>
            {customer ? (
              <Pressable onPress={() => setCustomer(null)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Remove customer">
                <Icon name="close" size={15} color={c.textSecondary} />
              </Pressable>
            ) : (
              <Icon name="chevron-right" size={16} color={c.textDisabled} />
            )}
          </Pressable>
          {prescription ? (
            <View style={[styles.cartRx, { backgroundColor: c.infoLight }]}>
              <Icon name="medical" size={14} color={c.info} />
              <Text style={[styles.cartRxText, { color: c.info }]} numberOfLines={1}>
                Rx: {prescription.patientName} · {prescription.doctor}
              </Text>
              <Pressable onPress={() => setPrescription(null)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Remove prescription">
                <Icon name="close" size={14} color={c.info} />
              </Pressable>
            </View>
          ) : null}
        </View>

        <FlatList
          data={cart}
          keyExtractor={(l) => l.batchId}
          style={styles.cartList}
          renderItem={({ item }) => (
            <View style={styles.cartLine}>
              <View style={styles.cartLineTexts}>
                <Text style={[styles.cartLineName, { color: c.text }]} numberOfLines={1}>
                  {item.name} · {item.strength}
                </Text>
                <Text style={[styles.cartLineSub, { color: c.textSecondary }]} numberOfLines={1}>
                  Batch {item.batchNo} · {formatMoney(item.unitPrice)} each
                </Text>
              </View>
              <View style={[styles.stepper, { borderColor: c.border }]}>
                <Pressable onPress={() => changeQty(item, -1)} style={styles.stepBtn} hitSlop={7} accessibilityRole="button" accessibilityLabel="Decrease">
                  <Icon name="minus" size={16} color={c.text} />
                </Pressable>
                <Text style={[styles.stepValue, { color: c.text }]}>{item.qty}</Text>
                <Pressable onPress={() => changeQty(item, 1)} style={styles.stepBtn} hitSlop={7} accessibilityRole="button" accessibilityLabel="Increase">
                  <Icon name="plus" size={16} color={c.text} />
                </Pressable>
              </View>
              <Text style={[styles.cartLineTotal, { color: c.text }]}>{formatMoney(lineTotal(item))}</Text>
              <Pressable onPress={() => setCart((prev) => prev.filter((l) => l.batchId !== item.batchId))} hitSlop={6} accessibilityRole="button" accessibilityLabel="Remove item">
                <Icon name="trash" size={16} color={c.error} />
              </Pressable>
            </View>
          )}
        />

        <View style={styles.discountRow}>
          <Text style={[styles.discountLabel, { color: c.text }]}>Discount</Text>
          <TextInput
            style={[styles.discountInput, { borderColor: c.border, color: c.text }]}
            value={discount}
            onChangeText={(t) => setDiscount(t.replace(/[^0-9.]/g, ''))}
            placeholder="0"
            placeholderTextColor={c.textDisabled}
            keyboardType="decimal-pad"
          />
        </View>

        <View style={[styles.totals, { borderTopColor: c.divider }]}>
          <View style={styles.totalRow}>
            <Text style={[styles.totalLabel, { color: c.textSecondary }]}>Subtotal</Text>
            <Text style={[styles.totalValue, { color: c.text }]}>{formatMoney(totals.subtotal)}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={[styles.totalLabel, { color: c.textSecondary }]}>Discount</Text>
            <Text style={[styles.totalValue, { color: c.error }]}>- {formatMoney(Number(discount) || 0)}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={[styles.totalLabel, { color: c.textSecondary }]}>Tax</Text>
            <Text style={[styles.totalValue, { color: c.text }]}>{formatMoney(totals.tax)}</Text>
          </View>
          <View style={[styles.totalRow, styles.grandRow]}>
            <Text style={[styles.grandLabel, { color: c.text }]}>Total</Text>
            <Text style={[styles.grandValue, { color: c.primaryDark }]}>{formatMoney(totals.total)}</Text>
          </View>
        </View>

        <View style={styles.cartActions}>
          <Pressable onPress={proceedToPayment} accessibilityRole="button">
            <View style={[styles.payBtn, { backgroundColor: c.primary }]}>
              <Text style={styles.payBtnText}>Proceed to Payment</Text>
            </View>
          </Pressable>
        </View>
      </AppModal>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  searchRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 13,
    height: 46,
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14.5,
    paddingVertical: 0,
  },
  scanBtn: {
    width: 46,
    height: 46,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  grid: {
    paddingHorizontal: 16,
    paddingBottom: 120,
    gap: 4,
  },
  gridRow: {
    gap: 12,
  },
  productCell: {
    flex: 1,
  },
  productCard: {
    padding: 12,
    marginBottom: 12,
  },
  productSoldOut: {
    opacity: 0.6,
  },
  productTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 9,
  },
  productIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  productName: {
    fontSize: 14,
    fontWeight: '700',
  },
  productGeneric: {
    fontSize: 11.5,
    marginTop: 2,
  },
  productBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 9,
  },
  productPrice: {
    fontSize: 14,
    fontWeight: '800',
  },
  stockText: {
    fontSize: 11,
    fontWeight: '600',
  },
  empty: {
    textAlign: 'center',
    paddingVertical: 32,
    fontSize: 14,
  },
  cartBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    paddingVertical: 13,
    paddingHorizontal: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 14,
    elevation: 10,
  },
  cartCount: {
    minWidth: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 7,
  },
  cartCountText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  cartBarText: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
  cartBarTotal: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  cartHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  cartTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  cartCustomer: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 6,
    marginBottom: 10,
  },
  cartCustomerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    padding: 7,
  },
  cartCustomerText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
  },
  cartRx: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 9,
    padding: 8,
    marginHorizontal: 4,
    marginBottom: 4,
  },
  cartRxText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  cartList: {
    maxHeight: 240,
  },
  cartLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
  },
  cartLineTexts: {
    flex: 1,
  },
  cartLineName: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  cartLineSub: {
    fontSize: 11.5,
    marginTop: 1,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 10,
  },
  stepBtn: {
    width: 30,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: {
    fontSize: 13.5,
    fontWeight: '800',
    minWidth: 26,
    textAlign: 'center',
  },
  cartLineTotal: {
    fontSize: 12.5,
    fontWeight: '700',
    width: 68,
    textAlign: 'right',
  },
  discountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 8,
  },
  discountLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    flex: 1,
  },
  discountInput: {
    width: 110,
    borderWidth: 1.5,
    borderRadius: 10,
    height: 40,
    paddingHorizontal: 12,
    fontSize: 14,
    textAlign: 'right',
  },
  totals: {
    borderTopWidth: 1,
    marginTop: 12,
    paddingTop: 8,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  totalLabel: {
    fontSize: 13,
  },
  totalValue: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  grandRow: {
    paddingTop: 8,
    marginTop: 2,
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
  cartActions: {
    marginTop: 14,
  },
  payBtn: {
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  payBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
});
