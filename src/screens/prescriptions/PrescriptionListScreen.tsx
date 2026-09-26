import React, { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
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
import { formatDate } from '../../utils/format';
import { PrescriptionStatus } from '../../types';
import { useApi } from '../../api/hooks';
import { listPrescriptions } from '../../api/prescriptions.api';
import { listNotifications } from '../../api/notifications.api';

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

  const { data, loading, error, reload } = useApi(async () => {
    const [prescriptions, notifs] = await Promise.all([
      listPrescriptions(filter === 'all' ? undefined : { status: filter }),
      listNotifications(true),
    ]);
    return { prescriptions: [...prescriptions].sort((a, b) => b.date.localeCompare(a.date)), unread: notifs.unreadCount };
  }, [filter]);

  const rows = data?.prescriptions ?? [];

  if (loading && !data) {
    return (
      <View style={[styles.flex, styles.center, { backgroundColor: c.background }]}>
        <ActivityIndicator color={c.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader
        title="Prescriptions"
        subtitle="Manual entry — AI review coming soon"
        bellCount={data?.unread ?? 0}
        onBellPress={() => navigation.navigate('Notifications')}
      />
      <View style={styles.controls}>
        <View style={styles.chips}>
          <Chip label="All" selected={filter === 'all'} onPress={() => setFilter('all')} />
          <Chip label="Pending" selected={filter === 'pending'} onPress={() => setFilter('pending')} />
          <Chip label="Verified" selected={filter === 'verified'} onPress={() => setFilter('verified')} />
          <Chip label="Rejected" selected={filter === 'rejected'} onPress={() => setFilter('rejected')} />
        </View>
      </View>
      {error && !data ? (
        <EmptyState
          icon="alert-circle"
          title="Couldn't load prescriptions"
          message={error}
          actionLabel="Retry"
          onAction={reload}
        />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(p) => p.id}
          contentContainerStyle={styles.list}
          renderItem={({ item: p }) => (
            <Pressable onPress={() => navigation.navigate('PrescriptionDetail', { id: p.id })} accessibilityRole="button">
              <Card style={styles.row}>
                <View style={[styles.rowIcon, { backgroundColor: c.infoLight }]}>
                  <Icon name="image" size={18} color={c.info} />
                </View>
                <View style={styles.rowTexts}>
                  <View style={styles.titleRow}>
                    <Text style={[styles.rowTitle, { color: c.text }]} numberOfLines={1}>
                      {p.patientName}{p.doctor ? ` · ${p.doctor}` : ''}
                    </Text>
                    <StatusPill status={TONE[p.status]} label={p.status} />
                  </View>
                  <Text style={[styles.rowSub, { color: c.textSecondary }]} numberOfLines={1}>
                    {formatDate(p.date)}
                  </Text>
                </View>
              </Card>
            </Pressable>
          )}
          ListEmptyComponent={
            <EmptyState icon="medical" title="No prescriptions" message="Add one manually to get started." />
          }
        />
      )}
      <FAB onPress={() => navigation.navigate('PrescriptionAdd')} icon="plus" label="New" />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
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
