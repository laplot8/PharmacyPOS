import React, { useMemo } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Avatar } from '../../components/Avatar';
import { StatusPill } from '../../components/StatusPill';
import { SectionHeader } from '../../components/SectionHeader';
import { Icon } from '../../components/Icon';
import { EmptyState } from '../../components/EmptyState';
import { MainStackParamList } from '../../navigation/types';
import { loginActivities, sales, userById } from '../../data/store';
import { formatDateTime, timeAgo } from '../../utils/format';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const UserActivityScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<MainStackParamList, 'UserActivity'>>();
  const user = userById(route.params.id);

  const activities = useMemo(
    () => (user ? loginActivities[user.id] ?? [] : []),
    [user],
  );
  const userSales = useMemo(
    () => sales.filter((s) => s.cashierId === route.params.id).length,
    [route.params.id],
  );

  if (!user) {
    return (
      <View style={[styles.flex, { backgroundColor: c.background }]}>
        <AppHeader title="Activity" onBack={() => navigation.goBack()} />
        <EmptyState icon="alert-circle" title="User not found" onAction={() => navigation.goBack()} actionLabel="Go back" />
      </View>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title="Activity & Logins" subtitle={user.name} onBack={() => navigation.goBack()} />
      <FlatList
        data={activities}
        keyExtractor={(a) => a.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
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
                <Text style={[styles.statValue, { color: c.text }]}>{userSales}</Text>
              </View>
              <View style={styles.statRow}>
                <Text style={[styles.statLabel, { color: c.textSecondary }]}>Recorded logins</Text>
                <Text style={[styles.statValue, { color: c.text }]}>{activities.length}</Text>
              </View>
              <View style={[styles.statRow, styles.lastStat]}>
                <Text style={[styles.statLabel, { color: c.textSecondary }]}>Last seen</Text>
                <Text style={[styles.statValue, { color: c.text }]}>{user.lastLogin ? timeAgo(user.lastLogin) : '—'}</Text>
              </View>
            </Card>
            <SectionHeader title="Login History" />
          </View>
        }
        renderItem={({ item: a }) => (
          <Card style={styles.logRow}>
            <View
              style={[
                styles.logIcon,
                { backgroundColor: a.result === 'success' ? c.successLight : c.errorLight },
              ]}
            >
              <Icon name={a.result === 'success' ? 'check' : 'close'} size={15} color={a.result === 'success' ? c.success : c.error} />
            </View>
            <View style={styles.logTexts}>
              <Text style={[styles.logTitle, { color: c.text }]}>
                {a.result === 'success' ? 'Successful sign-in' : 'Failed sign-in attempt'}
              </Text>
              <Text style={[styles.logSub, { color: c.textSecondary }]} numberOfLines={1}>
                {a.device} · {a.ip}
              </Text>
              <Text style={[styles.logMeta, { color: c.textDisabled }]}>{formatDateTime(a.at)}</Text>
            </View>
          </Card>
        )}
        ListEmptyComponent={
          <EmptyState icon="history" title="No login history" message="Activity recorded by the system will show here." />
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
  header: {
    marginBottom: 8,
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
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
  },
  logIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logTexts: {
    flex: 1,
  },
  logTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  logSub: {
    fontSize: 12,
    marginTop: 2,
  },
  logMeta: {
    fontSize: 11,
    marginTop: 3,
  },
});
