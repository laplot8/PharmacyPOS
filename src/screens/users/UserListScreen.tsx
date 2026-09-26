import React, { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Avatar } from '../../components/Avatar';
import { StatusPill } from '../../components/StatusPill';
import { SearchInput } from '../../components/SearchInput';
import { FAB } from '../../components/FAB';
import { EmptyState } from '../../components/EmptyState';
import { MainStackParamList } from '../../navigation/types';
import { timeAgo } from '../../utils/format';
import { useApi } from '../../api/hooks';
import { listUsers } from '../../api/users.api';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const UserListScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const [query, setQuery] = useState('');

  const { data: users, loading, error, reload } = useApi(() => listUsers(query.trim() ? { q: query.trim() } : undefined), [query]);
  const rows = users ?? [];

  if (loading && !users) {
    return (
      <View style={[styles.flex, styles.center, { backgroundColor: c.background }]}>
        <ActivityIndicator color={c.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title="User Management" subtitle={`${rows.length} team members`} onBack={() => navigation.goBack()} />
      <View style={styles.controls}>
        <SearchInput value={query} onChangeText={setQuery} placeholder="Search name or email..." />
      </View>
      {error && !users ? (
        <EmptyState
          icon="alert-circle"
          title="Couldn't load users"
          message={error}
          actionLabel="Retry"
          onAction={reload}
        />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(u) => u.id}
          contentContainerStyle={styles.list}
          renderItem={({ item: u }) => (
            <Pressable onPress={() => navigation.navigate('UserForm', { id: u.id })} accessibilityRole="button">
              <Card style={styles.row}>
                <Avatar name={u.name} size={42} tone={u.role === 'admin' ? 'info' : 'primary'} />
                <View style={styles.rowTexts}>
                  <Text style={[styles.rowTitle, { color: c.text }]} numberOfLines={1}>{u.name}</Text>
                  <Text style={[styles.rowSub, { color: c.textSecondary }]} numberOfLines={1}>
                    {u.email}
                  </Text>
                  <Text style={[styles.rowMeta, { color: c.textDisabled }]}>
                    Last login {u.lastLogin ? timeAgo(u.lastLogin) : 'never'}
                  </Text>
                </View>
                <View style={styles.rowRight}>
                  <StatusPill status={u.role === 'admin' ? 'info' : 'neutral'} label={u.role === 'admin' ? 'Admin' : 'Cashier'} withDot={false} />
                  <StatusPill status={u.status === 'active' ? 'success' : 'error'} label={u.status} />
                </View>
              </Card>
            </Pressable>
          )}
          ListEmptyComponent={
            <EmptyState icon="users" title="No users found" />
          }
        />
      )}
      <FAB onPress={() => navigation.navigate('UserForm', {})} icon="user" label="Add" />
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
  rowTexts: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  rowSub: {
    fontSize: 12,
    marginTop: 2,
  },
  rowMeta: {
    fontSize: 11,
    marginTop: 3,
  },
  rowRight: {
    alignItems: 'flex-end',
    gap: 5,
  },
});
