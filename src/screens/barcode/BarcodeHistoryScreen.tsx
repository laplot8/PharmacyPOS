import React, { useMemo } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { StatusPill } from '../../components/StatusPill';
import { EmptyState } from '../../components/EmptyState';
import { MainStackParamList } from '../../navigation/types';
import { formatDateTime } from '../../utils/format';

type Nav = NativeStackNavigationProp<MainStackParamList>;

interface PrintJob {
  id: string;
  at: string;
  medicine: string;
  labels: number;
  size: string;
  by: string;
  status: 'completed' | 'queued';
}

const makeJobs = (): PrintJob[] => {
  const base = [
    { medicine: 'Panadol Extra', labels: 48, size: 'Medium 50×30mm', by: 'Ahmed Raza' },
    { medicine: 'Augmentin 625', labels: 24, size: 'Small 30×20mm', by: 'Ahmed Raza' },
    { medicine: 'Centrum Adults', labels: 96, size: 'Large 75×50mm', by: 'Fatima Zahra' },
    { medicine: 'Ventolin Inhaler', labels: 24, size: 'Medium 50×30mm', by: 'Sara Khan' },
    { medicine: 'Betadine Ointment', labels: 48, size: 'Small 30×20mm', by: 'Ahmed Raza' },
  ];
  return base.map((j, i) => {
    const at = new Date(Date.now() - (i * 86400000 * 3 + 36000000));
    return {
      id: `JOB-${String(2041 - i)}`,
      at: at.toISOString(),
      medicine: j.medicine,
      labels: j.labels,
      size: j.size,
      by: j.by,
      status: i === 0 ? 'queued' : 'completed',
    };
  });
};

/**
 * UI-ONLY barcode print history (Week 1). Jobs are demo data; persistence
 * arrives with the backend.
 */
export const BarcodeHistoryScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const jobs = useMemo(() => makeJobs(), []);
  const totalLabels = jobs.reduce((s, j) => s + j.labels, 0);

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title="Barcode History" subtitle={`${totalLabels} labels printed recently`} onBack={() => navigation.goBack()} />
      <FlatList
        data={jobs}
        keyExtractor={(j) => j.id}
        contentContainerStyle={styles.list}
        renderItem={({ item: job }) => (
          <Card style={styles.row}>
            <View style={styles.rowTop}>
              <Text style={[styles.rowTitle, { color: c.text }]} numberOfLines={1}>{job.medicine}</Text>
              <StatusPill status={job.status === 'completed' ? 'success' : 'info'} label={job.status === 'completed' ? 'Printed' : 'Queued'} />
            </View>
            <Text style={[styles.rowSub, { color: c.textSecondary }]}>
              {job.labels} labels · {job.size}
            </Text>
            <View style={styles.rowMetaRow}>
              <Text style={[styles.rowMeta, { color: c.textDisabled }]}>{formatDateTime(job.at)}</Text>
              <Text style={[styles.rowMeta, { color: c.textDisabled }]}>by {job.by}</Text>
            </View>
          </Card>
        )}
        ListEmptyComponent={
          <EmptyState icon="print" title="No print jobs yet" message="Printed label jobs will appear here." />
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: {
    padding: 16,
    paddingBottom: 32,
    gap: 10,
  },
  row: {
    padding: 14,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  rowTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  rowSub: {
    fontSize: 12,
    marginTop: 3,
  },
  rowMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  rowMeta: {
    fontSize: 11,
  },
});
