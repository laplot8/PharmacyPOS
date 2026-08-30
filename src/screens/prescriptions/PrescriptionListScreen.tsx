import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { StatusPill } from '../../components/StatusPill';
import { Chip } from '../../components/Chip';
import { Icon } from '../../components/Icon';
import { FAB } from '../../components/FAB';
import { EmptyState } from '../../components/EmptyState';
import { MainStackParamList } from '../../navigation/types';
import { prescriptions, unreadCount } from '../../data/store';
import { formatDate } from '../../utils/format';
import { PrescriptionStatus } from '../../types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

const TONE: Record<PrescriptionStatus, 'success' | 'warning' | 'error' | 'info'> = {
  verified: 'success',
  pending: 'warning',
  rejected: 'error',
  attached: 'info',
};

export const PrescriptionListScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const [filter, setFilter] = useState<'all' | PrescriptionStatus>('all');

  const rows = useMemo(() => {
    const list = [...prescriptions].sort((a, b) => b.date.localeCompare(a.date));
    return filter === 'all' ? list : list.filter((p) => p.status === filter);
  }, [filter]);

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader
        title="Prescriptions"
        subtitle="Manual entry + AI review (demo)"
        bellCount={unreadCount()}
        onBellPress={() => navigation.navigate('Notifications')}
      />
      <View style={styles.controls}>
        <View style={styles.chips}>
          <Chip label="All" selected={filter === 'all'} onPress={() => setFilter('all')} />
          <Chip label="Pending" selected={filter === 'pending'} onPress={() => setFilter('pending')} />
          <Chip label="Verified" selected={filter === 'verified'} onPress={() => setFilter('verified')} />
          <Chip label="Attached" selected={filter === 'attached'} onPress={() => setFilter('attached')} />
          <Chip label="Rejected" selected={filter === 'rejected'} onPress={() => setFilter('rejected')} />
        </View>
      </View>
      <FlatList
        data={rows}
        keyExtractor={(p) => p.id}
        contentContainerStyle={styles.list}
        renderItem={({ item: p }) => (
          <Pressable onPress={() => navigation.navigate('PrescriptionDetail', { id: p.id })} accessibilityRole="button">
            <Card style={styles.row}>
              <View style={[styles.rowIcon, { backgroundColor: p.source === 'camera' ? c.primaryLight : c.infoLight }]}>
                <Icon name={p.source === 'camera' ? 'camera' : 'image'} size={18} color={p.source === 'camera' ? c.primary : c.info} />
              </View>
              <View style={styles.rowTexts}>
                <View style={styles.titleRow}>
                  <Text style={[styles.rowTitle, { color: c.text }]} numberOfLines={1}>
                    {p.patientName} · {p.doctor}
                  </Text>
                  <StatusPill status={TONE[p.status]} label={p.status} />
                </View>
                <Text style={[styles.rowSub, { color: c.textSecondary }]} numberOfLines={1}>
                  {p.items.length} medicines · {formatDate(p.date)}
                </Text>
              </View>
            </Card>
          </Pressable>
        )}
        ListEmptyComponent={
          <EmptyState icon="medical" title="No prescriptions" message="Add one with the camera or an upload." />
        }
      />
      <FAB onPress={() => navigation.navigate('PrescriptionAdd')} icon="camera" label="New" />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  controls: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  list: {
    padding: 16,
    paddingBottom: 110,
    gap: 10,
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
  rowTexts: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 1,
  },
  rowSub: {
    fontSize: 12,
    marginTop: 2,
  },
});
