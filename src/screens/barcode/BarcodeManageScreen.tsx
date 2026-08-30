import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { SearchInput } from '../../components/SearchInput';
import { StatusPill } from '../../components/StatusPill';
import { AppModal } from '../../components/AppModal';
import { Button } from '../../components/Button';
import { BarcodeSvg } from '../../components/BarcodeSvg';
import { FAB } from '../../components/FAB';
import { useAuth } from '../../auth/AuthContext';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';
import { medicines, upsertMedicine } from '../../data/store';
import { generateBarcode } from '../../utils/format';

type Nav = NativeStackNavigationProp<MainStackParamList>;

/**
 * UI-ONLY barcode management (Week 1). Generating/assigning real barcode
 * records happens with the backend; this demo generates a plausible EAN-13
 * locally so the flow can be reviewed end-to-end.
 */
export const BarcodeManageScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const { user } = useAuth();
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [preview, setPreview] = useState<string | null>(null);
  const isAdmin = user?.role === 'admin';

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return medicines.filter(
      (m) => !q || m.name.toLowerCase().includes(q) || (m.barcode ?? '').includes(q),
    );
  }, [query]);

  const missingCount = medicines.filter((m) => !m.barcode).length;

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title="Barcode Management" subtitle="Search & assign product barcodes" onBack={() => navigation.goBack()} />
      <View style={styles.controls}>
        <SearchInput value={query} onChangeText={setQuery} placeholder="Search product name or barcode..." />
        <View style={[styles.infoRow, { backgroundColor: c.infoLight }]}>
          <Text style={[styles.infoText, { color: c.info }]}>
            {medicines.length - missingCount}/{medicines.length} products have barcodes · EAN-13
          </Text>
        </View>
      </View>

      {rows.map((m) => (
        <Pressable key={m.id} style={styles.rowWrap} onPress={() => setPreview(m.id)} accessibilityRole="button">
          <Card style={styles.row}>
            <View style={[styles.rowIcon, { backgroundColor: c.primaryLight }]}>
              <Text style={[styles.rowIconText, { color: c.primaryDark }]}>{m.name.slice(0, 2).toUpperCase()}</Text>
            </View>
            <View style={styles.rowTexts}>
              <Text style={[styles.rowTitle, { color: c.text }]} numberOfLines={1}>{m.name}</Text>
              <Text style={[styles.rowSub, { color: c.textSecondary }]} numberOfLines={1}>
                {m.barcode ?? 'No barcode assigned'}
              </Text>
            </View>
            {m.barcode ? (
              <StatusPill status="success" label="EAN-13" withDot={false} />
            ) : (
              <StatusPill status="warning" label="Missing" />
            )}
          </Card>
        </Pressable>
      ))}

      {isAdmin ? (
        <FAB
          icon="barcode"
          label="Generate"
          onPress={() => {
            const unassigned = medicines.find((m) => !m.barcode);
            if (!unassigned) {
              toast.show('All products already have barcodes', 'info');
              return;
            }
            upsertMedicine({ id: unassigned.id, barcode: generateBarcode(unassigned.id) });
            toast.show(`Barcode generated for ${unassigned.name}`);
          }}
        />
      ) : null}

      <AppModal visible={!!preview} onClose={() => setPreview(null)}>
        {(() => {
          const m = medicines.find((x) => x.id === preview);
          if (!m) return null;
          return (
            <View>
              <Text style={[styles.modalTitle, { color: c.text }]}>{m.name}</Text>
              <Text style={[styles.modalSub, { color: c.textSecondary }]}>
                {m.generic} · {m.strength}
              </Text>
              <View style={styles.barcodeBox}>
                <BarcodeSvg value={m.barcode ?? '0000000000000'} />
              </View>
              <View style={styles.modalActions}>
                <Button
                  title="Print Labels"
                  onPress={() => {
                    setPreview(null);
                    navigation.navigate('BarcodePrint', { medicineId: m.id });
                  }}
                />
                <Button title="Close" variant="ghost" onPress={() => setPreview(null)} />
              </View>
            </View>
          );
        })()}
      </AppModal>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  controls: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 10,
  },
  infoRow: {
    borderRadius: 11,
    padding: 11,
  },
  infoText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  rowWrap: {
    paddingHorizontal: 16,
    paddingTop: 10,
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
  rowIconText: {
    fontSize: 14,
    fontWeight: '800',
  },
  rowTexts: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  rowSub: {
    fontSize: 12,
    marginTop: 2,
    letterSpacing: 0.8,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  modalSub: {
    fontSize: 12.5,
    marginTop: 3,
  },
  barcodeBox: {
    marginTop: 14,
  },
  modalActions: {
    gap: 8,
    marginTop: 16,
  },
});
