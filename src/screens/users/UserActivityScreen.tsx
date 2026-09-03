import React from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Avatar } from '../../components/Avatar';
import { StatusPill } from '../../components/StatusPill';
import { SectionHeader } from '../../components/SectionHeader';
import { EmptyState } from '../../components/EmptyState';
import { MainStackParamList } from '../../navigation/types';
import { timeAgo } from '../../utils/format';
import { useApi } from '../../api/hooks';
import { getUser } from '../../api/users.api';
import { listSales } from '../../api/sales.api';

type Nav = NativeStackNavigationProp<MainStackParamList>;

async function loadUserActivity(id: string) {
  const [user, salesRes] = await Promise.all([getUser(id), listSales({ cashierId: id, limit: 1 })]);
  return { user, salesCount: salesRes.total };
}

/**
 * Login/device history isn't tracked by the backend (only `lastLoginAt` on
 * the user record — see backend/README.md "no refresh-token revocation
 * list" note, same reasoning: not built for a 2-role internal app). The
 * per-device login log this screen showed in Week 1 was mock data with no
 * real API behind it, so it's dropped here rather than kept as fake history.
 */
export const UserActivityScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<MainStackParamList, 'UserActivity'>>();

  const { data, loading, error, reload } = useApi(() => loadUserActivity(route.params.id), [route.params.id]);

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
        <AppHeader title="Activity" onBack={() => navigation.goBack()} />
        <EmptyState
          icon="alert-circle"
          title={error ? "Couldn't load activity" : 'User not found'}
          message={error ?? undefined}
          onAction={error ? reload : () => navigation.goBack()}
          actionLabel={error ? 'Retry' : 'Go back'}
        />
      </View>
    );
  }

  const { user, salesCount } = data;

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title="Activity & Logins" subtitle={user.name} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
        <Card style={styles.profileCard}>
          <Avatar name={user.name} size={50} tone={user.role === 'admin' ? 'info' : 'primary'} />
          <View style={styles.profileTexts}>
            <Text style={[styles.profileName, { color: c.text }]}>{user.name}</Text>
            <View style={styles.profilePills}>
              <StatusPill status={user.role === 'admin' ? 'info' : 'neutral'} label={user.role === 'admin' ? 'Administrator' : 'Cashier'} withDot={false} />
              <StatusPill status={user.status === 'active' ? 'success' : 'error'} label={user.status} />
            </View>
          </View>
        </Card>
        <Card style={styles.statCard}>
          <SectionHeader title="Quick Stats" />
          <View style={styles.statRow}>
            <Text style={[styles.statLabel, { color: c.textSecondary }]}>Sales processed</Text>
            <Text style={[styles.statValue, { color: c.text }]}>{salesCount}</Text>
          </View>
          <View style={[styles.statRow, styles.lastStat]}>
            <Text style={[styles.statLabel, { color: c.textSecondary }]}>Last seen</Text>
            <Text style={[styles.statValue, { color: c.text }]}>{user.lastLogin ? timeAgo(user.lastLogin) : '—'}</Text>
          </View>
        </Card>
        <EmptyState icon="history" title="Login history not tracked" message="Per-device login/IP logging isn't part of this backend yet." />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  list: {
    padding: 16,
    paddingBottom: 32,
    gap: 10,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    padding: 15,
    marginBottom: 10,
  },
  profileTexts: {
    flex: 1,
    gap: 5,
  },
  profileName: {
    fontSize: 16.5,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  profilePills: {
    flexDirection: 'row',
    gap: 8,
  },
  statCard: {
    padding: 16,
    marginBottom: 16,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(226, 232, 240, 0.7)',
  },
  lastStat: {
    borderBottomWidth: 0,
  },
  statLabel: {
    fontSize: 13.5,
  },
  statValue: {
    fontSize: 14,
    fontWeight: '700',
  },
});
