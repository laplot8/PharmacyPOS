import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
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
import {
  allBatchesOf, brandById, categoryById, deleteMedicine, manufacturerById,
  medicineById, stockOf, unreadCount,
} from '../../data/store';
import { daysUntil, formatDate, formatMoney } from '../../utils/format';
import { EmptyState } from '../../components/EmptyState';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const MedicineDetailScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<MainStackParamList, 'MedicineDetail'>>();
  const { user } = useAuth();
  const toast = useToast();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const isAdmin = user?.role === 'admin';

  const medicine = medicineById(route.params.id);
  // Plain compute (not memoized): edits from MedicineForm mutate this object,
  // and a memo would keep showing the pre-edit values when the user pops back.
  const batches = medicine ? allBatchesOf(medicine.id) : [];

  if (!medicine) {
    return (
      <View style={[styles.flex, { backgroundColor: c.background }]}>
        <AppHeader title="Medicine" onBack={() => navigation.goBack()} />
        <EmptyState icon="alert-circle" title="Medicine not found" onAction={() => navigation.goBack()} actionLabel="Go back" />
      </View>
    );
  }

  const stock = stockOf(medicine.id);
  const level = medicine.minStockLevel > 0 ? Math.min(1, stock / (medicine.minStockLevel * 2)) : 0.5;

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader
        title={medicine.name}
        subtitle={medicine.requiresRx ? 'Prescription required' : 'Over the counter'}
        onBack={() => navigation.goBack()}
        bellCount={unreadCount()}
        onBellPress={() => navigation.navigate('Notifications')}
        actions={
          isAdmin ? (
            <Pressable
              style={[styles.editBtn, { borderColor: c.border }]}
              onPress={() => navigation.navigate('MedicineForm', { id: medicine.id })}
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
          {medicine.description ? (
            <Text style={[styles.description, { color: c.textSecondary }]}>{medicine.description}</Text>
          ) : null}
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
          <DataRow label="Category" value={categoryById(medicine.categoryId)?.name} />
          <DataRow label="Brand" value={brandById(medicine.brandId)?.name} />
          <DataRow label="Manufacturer" value={manufacturerById(medicine.manufacturerId)?.name} />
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
              title="Delete Medicine"
              variant="ghost"
              onPress={() => setDeleteOpen(true)}
            />
          </View>
        ) : null}
      </ScrollView>

      <AppModal visible={deleteOpen} onClose={() => setDeleteOpen(false)}>
        <Text style={[styles.modalTitle, { color: c.text }]}>Delete Medicine?</Text>
        <Text style={[styles.modalMessage, { color: c.textSecondary }]}>
          {medicine.name} will be removed from the catalog. Existing batches and sales
          history are kept for records. This action is logged in the audit trail.
        </Text>
        <View style={styles.modalActions}>
          <Button
            title="Delete"
            onPress={() => {
              deleteMedicine(medicine.id);
              setDeleteOpen(false);
              toast.show('Medicine deleted');
              navigation.goBack();
            }}
          />
          <Button title="Cancel" variant="ghost" onPress={() => setDeleteOpen(false)} />
        </View>
      </AppModal>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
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
  description: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 12,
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
