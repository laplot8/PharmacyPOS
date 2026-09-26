import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../../theme';
import { AppModal } from '../../components/AppModal';
import { Icon } from '../../components/Icon';
import { StatusPill } from '../../components/StatusPill';
import { SearchInput } from '../../components/SearchInput';
import { Prescription } from '../../types';
import { listPrescriptions } from '../../api/prescriptions.api';
import { formatDate } from '../../utils/format';

interface PrescriptionAttachModalProps {
  visible: boolean;
  onClose: () => void;
  onAttach: (prescription: Prescription | null) => void;
}

/** Pick an open prescription (pending/verified) to attach to the POS cart. */
export const PrescriptionAttachModal: React.FC<PrescriptionAttachModalProps> = ({
  visible, onClose, onAttach,
}) => {
  const { themeColors: c } = useAppTheme();
  const [query, setQuery] = useState('');
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setLoading(true);
    listPrescriptions()
      .then(setPrescriptions)
      .finally(() => setLoading(false));
  }, [visible]);

  const open = prescriptions.filter((p) => !p.linkedSaleId && p.status !== 'rejected');
  const filtered = open.filter((p) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      p.patientName.toLowerCase().includes(q) ||
      p.doctor.toLowerCase().includes(q)
    );
  });

  return (
    <AppModal visible={visible} onClose={onClose}>
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: c.text }]}>Attach Prescription</Text>
        <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close">
          <Icon name="close" size={20} color={c.textSecondary} />
        </Pressable>
      </View>

      <SearchInput value={query} onChangeText={setQuery} placeholder="Search patient or doctor..." />
      {loading ? <ActivityIndicator color={c.primary} style={styles.loading} /> : null}

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        style={styles.list}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <Pressable
            onPress={() => {
              onAttach(item);
              onClose();
            }}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: c.surfaceAlt }]}
            accessibilityRole="button"
          >
            <View style={[styles.rxIcon, { backgroundColor: c.primaryLight }]}>
              <Icon name="medical" size={17} color={c.primary} />
            </View>
            <View style={styles.rowTexts}>
              <Text style={[styles.rowTitle, { color: c.text }]}>
                {item.patientName} · {item.doctor}
              </Text>
              <Text style={[styles.rowSub, { color: c.textSecondary }]}>
                {formatDate(item.date)}
              </Text>
            </View>
            <StatusPill
              status={item.status === 'verified' ? 'success' : 'warning'}
              label={item.status === 'verified' ? 'Verified' : 'Pending'}
            />
          </Pressable>
        )}
        ListEmptyComponent={
          <Text style={[styles.empty, { color: c.textSecondary }]}>
            No open prescriptions found. Add one from the Prescriptions module.
          </Text>
        }
      />

      <Pressable
        onPress={() => {
          onAttach(null);
          onClose();
        }}
        style={[styles.skipRow, { borderColor: c.border }]}
        accessibilityRole="button"
      >
        <Text style={[styles.skipText, { color: c.textSecondary }]}>Skip — no prescription</Text>
      </Pressable>
    </AppModal>
  );
};

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  list: {
    marginTop: 10,
    maxHeight: 320,
  },
  loading: {
    marginTop: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  rxIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTexts: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  rowSub: {
    fontSize: 12,
    marginTop: 1,
  },
  empty: {
    textAlign: 'center',
    paddingVertical: 20,
    fontSize: 13.5,
    lineHeight: 19,
  },
  skipRow: {
    borderWidth: 1.5,
    borderRadius: 12,
    alignItems: 'center',
    paddingVertical: 12,
    marginTop: 8,
  },
  skipText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
});
