import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../../theme';
import { AppModal } from '../../components/AppModal';
import { Icon } from '../../components/Icon';
import { Button } from '../../components/Button';
import { StatusPill } from '../../components/StatusPill';
import { Medicine, Batch } from '../../types';
import { listBatches } from '../../api/batches.api';
import { daysUntil, formatDate, formatMoney } from '../../utils/format';

/** Sellable = active status, not expired, in stock — FEFO order (soonest expiry first). Mirrors the backend's own `getSellableBatches`. */
function sellable(batches: Batch[]): Batch[] {
  return batches
    .filter((b) => b.quantity > 0 && daysUntil(b.expiry) >= 0)
    .sort((a, b) => a.expiry.localeCompare(b.expiry));
}

interface BatchSelectModalProps {
  visible: boolean;
  medicine?: Medicine;
  onClose: () => void;
  onAdd: (batch: Batch, qty: number) => void;
}

/** FEFO batch picker shown when adding a product to the POS cart. */
export const BatchSelectModal: React.FC<BatchSelectModalProps> = ({
  visible, medicine, onClose, onAdd,
}) => {
  const { themeColors: c } = useAppTheme();
  const [batches, setBatches] = useState<Batch[]>([]);
  const [selected, setSelected] = useState<Batch | null>(null);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (visible && medicine) {
      setLoading(true);
      listBatches({ medicineId: medicine.id, status: 'active' })
        .then((raw) => {
          const available = sellable(raw);
          setBatches(available);
          setSelected(available[0] ?? null);
          setQty(1);
        })
        .finally(() => setLoading(false));
    }
  }, [visible, medicine]);

  const expiryPill = (b: Batch) => {
    const days = daysUntil(b.expiry);
    if (days <= 30) return <StatusPill status="error" label={`${days}d left`} />;
    if (days <= 90) return <StatusPill status="warning" label={`${days}d left`} />;
    return <StatusPill status="success" label={`${days}d left`} />;
  };

  return (
    <AppModal visible={visible} onClose={onClose}>
      <View style={styles.headerRow}>
        <View style={styles.headerTexts}>
          <Text style={[styles.title, { color: c.text }]} numberOfLines={1}>
            {medicine?.name ?? 'Select batch'}
          </Text>
          <Text style={[styles.subtitle, { color: c.textSecondary }]}>
            {medicine ? `${medicine.generic} · ${medicine.strength}` : ''}
          </Text>
        </View>
        <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close">
          <Icon name="close" size={20} color={c.textSecondary} />
        </Pressable>
      </View>

      {medicine?.requiresRx ? (
        <View style={[styles.rxNote, { backgroundColor: c.warningLight }]}>
          <Icon name="alert" size={14} color="#B45309" />
          <Text style={[styles.rxText, { color: c.warningText }]}>
            Prescription-only item — attach a prescription at checkout.
          </Text>
        </View>
      ) : null}

      <Text style={[styles.sectionLabel, { color: c.textSecondary }]}>
        Available batches (FEFO — first expiring first)
      </Text>
      {loading ? (
        <ActivityIndicator color={c.primary} style={styles.loading} />
      ) : batches.length === 0 ? (
        <Text style={[styles.empty, { color: c.error }]}>No sellable batches in stock.</Text>
      ) : (
        <View style={styles.batchList}>
          {batches.map((b) => {
            const active = selected?.id === b.id;
            const disabled = b.quantity <= 0;
            return (
              <Pressable
                key={b.id}
                disabled={disabled}
                onPress={() => {
                  setSelected(b);
                  setQty(1);
                }}
                style={[
                  styles.batchRow,
                  {
                    borderColor: active ? c.primary : c.border,
                    backgroundColor: active ? c.primaryLight : c.surface,
                  },
                  disabled ? styles.batchRowDisabled : undefined,
                ]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <View style={styles.batchTexts}>
                  <Text style={[styles.batchNo, { color: c.text }]}>Batch {b.batchNo}</Text>
                  <Text style={[styles.batchMeta, { color: c.textSecondary }]}>
                    {formatDate(b.expiry)} · {b.quantity} available
                  </Text>
                </View>
                {expiryPill(b)}
                {active ? <Icon name="check" size={18} color={c.primary} /> : null}
              </Pressable>
            );
          })}
        </View>
      )}

      {selected ? (
        <View style={styles.qtyRow}>
          <Text style={[styles.qtyLabel, { color: c.text }]}>Quantity</Text>
          <View style={[styles.stepper, { borderColor: c.border }]}>
            <Pressable
              onPress={() => setQty((q) => Math.max(1, q - 1))}
              style={styles.stepBtn}
              hitSlop={4}
              accessibilityRole="button"
              accessibilityLabel="Decrease quantity"
            >
              <Icon name="minus" size={18} color={c.text} />
            </Pressable>
            <Text style={[styles.qtyValue, { color: c.text }]}>{qty}</Text>
            <Pressable
              onPress={() => setQty((q) => Math.min(selected.quantity, q + 1))}
              style={styles.stepBtn}
              hitSlop={4}
              accessibilityRole="button"
              accessibilityLabel="Increase quantity"
            >
              <Icon name="plus" size={18} color={c.text} />
            </Pressable>
          </View>
          <Text style={[styles.lineTotal, { color: c.primaryDark }]}>
            {formatMoney(qty * (medicine?.salePrice ?? 0))}
          </Text>
        </View>
      ) : null}

      <View style={styles.actions}>
        <Button
          title="Add to Cart"
          onPress={() => {
            if (selected && medicine) onAdd(selected, qty);
            onClose();
          }}
          disabled={!selected}
        />
      </View>
    </AppModal>
  );
};

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 10,
  },
  headerTexts: {
    flex: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 12.5,
    marginTop: 2,
  },
  rxNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  rxText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  batchList: {
    gap: 8,
  },
  batchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderRadius: 12,
    padding: 12,
  },
  batchRowDisabled: {
    opacity: 0.5,
  },
  batchTexts: {
    flex: 1,
  },
  batchNo: {
    fontSize: 14,
    fontWeight: '700',
  },
  batchMeta: {
    fontSize: 12,
    marginTop: 2,
  },
  empty: {
    fontSize: 13,
    fontWeight: '600',
    paddingVertical: 8,
  },
  loading: {
    paddingVertical: 16,
  },
  qtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    gap: 12,
  },
  qtyLabel: {
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 12,
  },
  stepBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyValue: {
    fontSize: 15,
    fontWeight: '800',
    minWidth: 34,
    textAlign: 'center',
  },
  lineTotal: {
    fontSize: 14,
    fontWeight: '800',
    width: 84,
    textAlign: 'right',
  },
  actions: {
    marginTop: 16,
  },
});
