import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { DataRow } from '../../components/DataRow';
import { StatusPill } from '../../components/StatusPill';
import { SectionHeader } from '../../components/SectionHeader';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { AppModal } from '../../components/AppModal';
import { Input } from '../../components/Input';
import { useAuth } from '../../auth/AuthContext';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';
import { attachPrescriptionToSale, prescriptions, verifyPrescription } from '../../data/store';
import { formatDate } from '../../utils/format';
import { EmptyState } from '../../components/EmptyState';

type Nav = NativeStackNavigationProp<MainStackParamList>;

const TONE = {
  verified: 'success',
  pending: 'warning',
  rejected: 'error',
  attached: 'info',
} as const;

export const PrescriptionDetailScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<MainStackParamList, 'PrescriptionDetail'>>();
  const { user } = useAuth();
  const toast = useToast();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState('');

  const rx = prescriptions.find((p) => p.id === route.params.id);
  const isAdmin = user?.role === 'admin';

  if (!rx) {
    return (
      <View style={[styles.flex, { backgroundColor: c.background }]}>
        <AppHeader title="Prescription" onBack={() => navigation.goBack()} />
        <EmptyState icon="alert-circle" title="Prescription not found" onAction={() => navigation.goBack()} actionLabel="Go back" />
      </View>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title={rx.id} subtitle={rx.patientName} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Card style={styles.card}>
          <View style={styles.statusRow}>
            <StatusPill status={TONE[rx.status]} label={rx.status.toUpperCase()} withDot={false} />
            <Text style={[styles.sourceText, { color: c.textSecondary }]}>
              {rx.source === 'camera' ? 'Captured via camera' : 'Uploaded file'}
            </Text>
          </View>
          <DataRow label="Patient" value={rx.patientName} />
          <DataRow label="Doctor" value={rx.doctor} />
          <DataRow label="Date" value={formatDate(rx.date)} />
          {rx.notes ? <DataRow label="Notes" value={rx.notes} /> : null}
          {rx.reviewedBy ? <DataRow label="Reviewed By" value={rx.reviewedBy} /> : null}
          {rx.rejectReason ? <DataRow label="Rejection Reason" value={rx.rejectReason} valueColor={c.error} /> : null}
        </Card>

        <Card style={styles.card}>
          <SectionHeader title="Attached Images" />
          <View style={styles.imageRow}>
            {rx.images.map((img) => (
              <View key={img} style={[styles.imagePlaceholder, { backgroundColor: c.surfaceAlt, borderColor: c.border }]}>
                <Icon name="image" size={26} color={c.textDisabled} />
                <Text style={[styles.imageName, { color: c.textDisabled }]} numberOfLines={1}>{img}</Text>
              </View>
            ))}
          </View>
        </Card>

        <Card style={styles.card}>
          <SectionHeader title={`Medicines (${rx.items.length})`} />
          {rx.items.length === 0 ? (
            <Text style={[styles.emptyText, { color: c.textSecondary }]}>
              No medicines recorded yet — run the AI analysis to detect them.
            </Text>
          ) : (
            rx.items.map((item, i) => (
              <View key={i} style={styles.medRow}>
                <View style={styles.medTexts}>
                  <Text style={[styles.medName, { color: c.text }]}>{item.name}</Text>
                  {item.dosage ? (
                    <Text style={[styles.medDosage, { color: c.textSecondary }]}>{item.dosage}</Text>
                  ) : null}
                </View>
                {item.confidence !== undefined ? (
                  <StatusPill status="info" label={`${Math.round(item.confidence * 100)}% match`} withDot={false} />
                ) : null}
              </View>
            ))
          )}
        </Card>

        <View style={styles.actions}>
          {rx.status === 'pending' ? (
            <>
              <Button
                title="Open AI Review (Demo)"
                variant="outline"
                onPress={() => navigation.navigate('AiReview', { prescriptionId: rx.id })}
              />
              {isAdmin ? (
                <>
                  <Button
                    title="Verify Prescription"
                    onPress={() => {
                      verifyPrescription(rx.id, 'verified', user?.name ?? 'Admin');
                      toast.show('Prescription verified');
                      navigation.replace('PrescriptionDetail', { id: rx.id });
                    }}
                  />
                  <Button title="Reject" variant="ghost" onPress={() => setRejectOpen(true)} />
                </>
              ) : null}
            </>
          ) : null}
          {rx.status === 'verified' ? (
            <Button
              title="Attach to POS Sale"
              onPress={() => {
                attachPrescriptionToSale(rx.id, 'pending-sale');
                toast.show('Attach the Rx items from the POS cart');
                navigation.navigate('POS');
              }}
            />
          ) : null}
        </View>
      </ScrollView>

      <AppModal visible={rejectOpen} onClose={() => setRejectOpen(false)}>
        <Text style={[styles.modalTitle, { color: c.text }]}>Reject Prescription</Text>
        <Input
          label="Reason"
          required
          value={reason}
          onChangeText={setReason}
          placeholder="e.g. Image unreadable, dose illegible"
        />
        <View style={styles.modalActions}>
          <Button
            title="Reject"
            onPress={() => {
              verifyPrescription(rx.id, 'rejected', user?.name ?? 'Admin', reason.trim() || 'Rejected by admin');
              toast.show('Prescription rejected');
              setRejectOpen(false);
              navigation.replace('PrescriptionDetail', { id: rx.id });
            }}
          />
          <Button title="Cancel" variant="ghost" onPress={() => setRejectOpen(false)} />
        </View>
      </AppModal>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  card: {
    padding: 16,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  sourceText: {
    fontSize: 12,
    fontWeight: '600',
  },
  imageRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  imagePlaceholder: {
    width: 120,
    height: 90,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  imageName: {
    fontSize: 10,
    maxWidth: 100,
  },
  medRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(226, 232, 240, 0.6)',
  },
  medTexts: {
    flex: 1,
  },
  medName: {
    fontSize: 14,
    fontWeight: '600',
  },
  medDosage: {
    fontSize: 12,
    marginTop: 2,
  },
  emptyText: {
    fontSize: 13,
    lineHeight: 18,
    paddingVertical: 6,
  },
  actions: {
    gap: 10,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
    marginBottom: 12,
  },
  modalActions: {
    gap: 8,
  },
});
