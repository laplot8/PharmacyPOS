import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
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
import { formatDate } from '../../utils/format';
import { EmptyState } from '../../components/EmptyState';
import { useApi } from '../../api/hooks';
import { getPrescription, verifyPrescription, rejectPrescription } from '../../api/prescriptions.api';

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
  const [busy, setBusy] = useState(false);
  const isAdmin = user?.role === 'admin';

  const { data: rx, loading, error, reload } = useApi(() => getPrescription(route.params.id), [route.params.id]);

  if (loading && !rx) {
    return (
      <View style={[styles.flex, styles.center, { backgroundColor: c.background }]}>
        <ActivityIndicator color={c.primary} />
      </View>
    );
  }

  if (!rx || error) {
    return (
      <View style={[styles.flex, { backgroundColor: c.background }]}>
        <AppHeader title="Prescription" onBack={() => navigation.goBack()} />
        <EmptyState
          icon="alert-circle"
          title={error ? "Couldn't load prescription" : 'Prescription not found'}
          message={error ?? undefined}
          onAction={error ? reload : () => navigation.goBack()}
          actionLabel={error ? 'Retry' : 'Go back'}
        />
      </View>
    );
  }

  const handleVerify = async () => {
    setBusy(true);
    try {
      await verifyPrescription(rx.id);
      toast.show('Prescription verified');
      reload();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Could not verify prescription', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async () => {
    setBusy(true);
    try {
      await rejectPrescription(rx.id, reason.trim() || 'Rejected by admin');
      toast.show('Prescription rejected');
      setRejectOpen(false);
      reload();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Could not reject prescription', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title="Prescription" subtitle={rx.patientName} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Card style={styles.card}>
          <View style={styles.statusRow}>
            <StatusPill status={TONE[rx.status]} label={rx.status.toUpperCase()} withDot={false} />
          </View>
          <DataRow label="Patient" value={rx.patientName} />
          <DataRow label="Doctor" value={rx.doctor || '—'} />
          <DataRow label="Date" value={formatDate(rx.date)} />
          {rx.notes ? <DataRow label="Notes" value={rx.notes} /> : null}
          {rx.reviewedBy ? <DataRow label="Reviewed By" value={rx.reviewedBy} /> : null}
          {rx.rejectReason ? <DataRow label="Rejection Reason" value={rx.rejectReason} valueColor={c.error} /> : null}
        </Card>

        <Card style={styles.card} onPress={() => navigation.navigate('AiReview', { prescriptionId: rx.id })}>
          <SectionHeader title="AI Analysis" />
          <View style={[styles.comingSoon, { backgroundColor: c.surfaceAlt }]}>
            <Icon name="verified" size={22} color={c.textDisabled} />
            <Text style={[styles.comingSoonText, { color: c.textSecondary }]}>
              AI-assisted medicine detection is coming soon.
            </Text>
            <Icon name="chevron-right" size={16} color={c.textDisabled} />
          </View>
        </Card>

        <View style={styles.actions}>
          {rx.status === 'pending' && isAdmin ? (
            <>
              <Button title="Verify Prescription" onPress={handleVerify} loading={busy} />
              <Button title="Reject" variant="ghost" onPress={() => setRejectOpen(true)} disabled={busy} />
            </>
          ) : null}
          {rx.status === 'verified' ? (
            <Text style={[styles.hintText, { color: c.textSecondary }]}>
              Attach this prescription to a sale from the POS cart's "Attach Prescription" step.
            </Text>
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
          <Button title="Reject" onPress={handleReject} loading={busy} />
          <Button title="Cancel" variant="ghost" onPress={() => setRejectOpen(false)} disabled={busy} />
        </View>
      </AppModal>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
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
  comingSoon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 12,
    padding: 14,
  },
  comingSoonText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: '500',
  },
  actions: {
    gap: 10,
  },
  hintText: {
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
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
