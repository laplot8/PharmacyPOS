import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Icon } from '../../components/Icon';
import { StatusPill } from '../../components/StatusPill';
import { DataRow } from '../../components/DataRow';
import { ProgressBar } from '../../components/ProgressBar';
import { AppModal } from '../../components/AppModal';
import { Button } from '../../components/Button';
import { SectionHeader } from '../../components/SectionHeader';
import { useAuth } from '../../auth/AuthContext';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';
import { daysUntil, formatDate, formatMoney } from '../../utils/format';
import { EmptyState } from '../../components/EmptyState';
import { useApi } from '../../api/hooks';
import { getMedicine, setMedicineActive } from '../../api/medicines.api';
import { listBatches } from '../../api/batches.api';
import { categoriesApi, brandsApi, manufacturersApi } from '../../api/catalog.api';
import { listNotifications } from '../../api/notifications.api';

type Nav = NativeStackNavigationProp<MainStackParamList>;

async function loadMedicineDetail(id: string) {
  const [medicine, batches, categories, brands, manufacturers, notifs] = await Promise.all([
    getMedicine(id),
    listBatches({ medicineId: id }),
    categoriesApi.list(),
    brandsApi.list(),
    manufacturersApi.list(),
    listNotifications(true),
  ]);
  const stock = batches.filter((b) => new Date(b.expiry).getTime() > Date.now()).reduce((a, b) => a + b.quantity, 0);
  return {
    medicine,
    batches,
    stock,
    categoryName: categories.find((c) => c.id === medicine.categoryId)?.name,
    brandName: brands.find((b) => b.id === medicine.brandId)?.name,
    manufacturerName: manufacturers.find((m) => m.id === medicine.manufacturerId)?.name,
    unread: notifs.unreadCount,
  };
}

export const MedicineDetailScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<MainStackParamList, 'MedicineDetail'>>();
  const { user } = useAuth();
  const toast = useToast();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const isAdmin = user?.role === 'admin';

  const { data, loading, error, reload } = useApi(() => loadMedicineDetail(route.params.id), [route.params.id]);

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
        <AppHeader title="Medicine" onBack={() => navigation.goBack()} />
        <EmptyState
          icon="alert-circle"
          title={error ? "Couldn't load medicine" : 'Medicine not found'}
          message={error ?? undefined}
          onAction={error ? reload : () => navigation.goBack()}
          actionLabel={error ? 'Retry' : 'Go back'}
        />
      </View>
    );
  }

  const { medicine, batches, stock, categoryName, brandName, manufacturerName } = data;
  const level = medicine.minStockLevel > 0 ? Math.min(1, stock / (medicine.minStockLevel * 2)) : 0.5;

  const handleDeactivate = async () => {
    setDeleting(true);
    try {
      await setMedicineActive(medicine.id, false);
      setDeleteOpen(false);
      toast.show('Medicine deactivated');
      navigation.goBack();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Could not deactivate medicine', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader
        title={medicine.name}
        subtitle={medicine.requiresRx ? 'Prescription required' : 'Over the counter'}
        onBack={() => navigation.goBack()}
        bellCount={data.unread}
        onBellPress={() => navigation.navigate('Notifications')}
        actions={
          isAdmin ? (
            <Pressable
              style={[styles.editBtn, { borderColor: c.border }]}
              onPress={() => navigation.navigate('MedicineForm', { id: medicine.id })}
              hitSlop={4}
              accessibilityRole="button"
              accessibilityLabel="Edit medicine"
            >
              <Icon name="edit" size={17} color={c.primary} />
            </Pressable>
          ) : null
        }
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Card style={styles.card}>
          <View style={styles.titleRow}>
            <View style={[styles.bigIcon, { backgroundColor: c.primaryLight }]}>
              <Icon name="pharmacy" size={26} color={c.primary} />
            </View>
            <View style={styles.titleTexts}>
              <Text style={[styles.name, { color: c.text }]}>{medicine.name}</Text>
              <Text style={[styles.generic, { color: c.textSecondary }]}>
                {medicine.generic} · {medicine.strength}
              </Text>
              <View style={styles.pillRow}>
                <StatusPill status="neutral" label={medicine.form} withDot={false} />
                {medicine.requiresRx ? <StatusPill status="info" label="Rx Only" withDot={false} /> : null}
              </View>
            </View>
          </View>
        </Card>

        <Card style={styles.card}>
          <SectionHeader title="Pricing" />
          <DataRow label="Purchase Price" value={formatMoney(medicine.purchasePrice)} />
          <DataRow label="Sale Price" value={formatMoney(medicine.salePrice)} valueColor={c.primaryDark} />
          <DataRow label="Tax Rate" value={`${medicine.taxRate}%`} />
        </Card>

        <Card style={styles.card}>
          <SectionHeader title="Stock" />
          <DataRow label="In Stock" value={`${stock} units`} />
          <DataRow label="Minimum Level" value={`${medicine.minStockLevel} units`} />
          <View style={styles.progressWrap}>
            <ProgressBar value={level} />
          </View>
          {stock <= medicine.minStockLevel ? (
            <StatusPill status="warning" label="Below minimum — reorder recommended" />
          ) : (
            <StatusPill status="success" label="Healthy stock" />
          )}
        </Card>

        <Card style={styles.card}>
          <SectionHeader title="Catalog Info" />
          <DataRow label="Category" value={categoryName} />
          <DataRow label="Brand" value={brandName} />
          <DataRow label="Manufacturer" value={manufacturerName} />
          <DataRow label="Barcode" value={medicine.barcode} />
        </Card>

        <Card style={styles.card}>
          <SectionHeader title={`Batches (${batches.length})`} />
          {batches.map((b) => {
            const days = daysUntil(b.expiry);
            const pill =
              days < 0 ? <StatusPill status="error" label="Expired" /> :
              days <= 30 ? <StatusPill status="error" label={`${days}d`} /> :
              days <= 90 ? <StatusPill status="warning" label={`${days}d`} /> :
              <StatusPill status="success" label="OK" />;
            return (
              <View key={b.id} style={styles.batchRow}>
                <View style={styles.batchTexts}>
                  <Text style={[styles.batchNo, { color: c.text }]}>Batch {b.batchNo}</Text>
                  <Text style={[styles.batchMeta, { color: c.textSecondary }]}>
                    {formatDate(b.expiry)} · {b.quantity} units
                  </Text>
                </View>
                {pill}
              </View>
            );
          })}
        </Card>

        {isAdmin ? (
          <View style={styles.actions}>
            <Button
              title="Print Barcode Labels"
              variant="outline"
              onPress={() => navigation.navigate('BarcodePrint', { medicineId: medicine.id })}
            />
            <Button
              title="Deactivate Medicine"
              variant="ghost"
              onPress={() => setDeleteOpen(true)}
            />
          </View>
        ) : null}
      </ScrollView>

      <AppModal visible={deleteOpen} onClose={() => setDeleteOpen(false)}>
        <Text style={[styles.modalTitle, { color: c.text }]}>Deactivate Medicine?</Text>
        <Text style={[styles.modalMessage, { color: c.textSecondary }]}>
          {medicine.name} will be hidden from the active catalog and can no longer be sold. Existing
          batches and sales history are kept for records. This action is logged in the audit trail.
        </Text>
        <View style={styles.modalActions}>
          <Button title="Deactivate" onPress={handleDeactivate} loading={deleting} />
          <Button title="Cancel" variant="ghost" onPress={() => setDeleteOpen(false)} disabled={deleting} />
        </View>
      </AppModal>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  editBtn: {
    width: 38,
    height: 38,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  card: {
    padding: 16,
  },
  titleRow: {
    flexDirection: 'row',
    gap: 14,
  },
  bigIcon: {
    width: 58,
    height: 58,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleTexts: {
    flex: 1,
  },
  name: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  generic: {
    fontSize: 13,
    marginTop: 2,
  },
  pillRow: {
    flexDirection: 'row',
    gap: 7,
    marginTop: 8,
  },
  progressWrap: {
    marginVertical: 10,
  },
  batchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(226, 232, 240, 0.6)',
  },
  batchTexts: {
    flex: 1,
  },
  batchNo: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  batchMeta: {
    fontSize: 12,
    marginTop: 1,
  },
  actions: {
    gap: 8,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  modalMessage: {
    fontSize: 13.5,
    lineHeight: 20,
    marginTop: 6,
    marginBottom: 18,
  },
  modalActions: {
    gap: 8,
  },
});
