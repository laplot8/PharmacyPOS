import React, { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Icon, IconName } from '../../components/Icon';
import { Chip } from '../../components/Chip';
import { EmptyState } from '../../components/EmptyState';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';
import { timeAgo } from '../../utils/format';
import { NotificationType } from '../../types';
import { useApi } from '../../api/hooks';
import { listNotifications, markNotificationRead, markAllNotificationsRead } from '../../api/notifications.api';

type Nav = NativeStackNavigationProp<MainStackParamList>;

const TYPE_ICON: Record<NotificationType, IconName> = {
  stock: 'alert',
  expiry: 'clock',
  payment: 'money',
  sale: 'receipt',
  security: 'shield',
  system: 'info',
};

const FILTERS: { key: 'all' | NotificationType; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'stock', label: 'Stock' },
  { key: 'expiry', label: 'Expiry' },
  { key: 'payment', label: 'Payments' },
  { key: 'security', label: 'Security' },
];

export const NotificationsScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const toast = useToast();
  const [filter, setFilter] = useState<'all' | NotificationType>('all');

  const { data, loading, error, reload } = useApi(async () => {
    const res = await listNotifications();
    return { items: [...res.items].sort((a, b) => b.at.localeCompare(a.at)), unread: res.unreadCount };
  });

  const rows = (data?.items ?? []).filter((n) => filter === 'all' || n.type === filter);
  const unread = data?.unread ?? 0;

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
        title="Notifications"
        subtitle={unread > 0 ? `${unread} unread` : 'All caught up'}
        onBack={() => navigation.goBack()}
        actions={
          unread > 0 ? (
            <Pressable
              onPress={async () => {
                await markAllNotificationsRead();
                reload();
                toast.show('All notifications marked read');
              }}
              accessibilityRole="button"
            >
              <Text style={[styles.markAll, { color: c.primary }]}>Mark all read</Text>
            </Pressable>
          ) : (
            <Pressable onPress={() => navigation.navigate('NotificationPrefs')} hitSlop={12} accessibilityRole="button" accessibilityLabel="Notification settings">
              <Icon name="sliders" size={19} color={c.textSecondary} />
            </Pressable>
          )
        }
      />
      <View style={styles.controls}>
        <View style={styles.chips}>
          {FILTERS.map((f) => (
            <Chip key={f.key} label={f.label} selected={filter === f.key} onPress={() => setFilter(f.key)} />
          ))}
        </View>
      </View>
      {error && !data ? (
        <EmptyState
          icon="alert-circle"
          title="Couldn't load notifications"
          message={error}
          actionLabel="Retry"
          onAction={reload}
        />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(n) => n.id}
          contentContainerStyle={styles.list}
          renderItem={({ item: n }) => (
            <Pressable
              onPress={async () => {
                if (!n.read) {
                  await markNotificationRead(n.id);
                  reload();
                }
              }}
              accessibilityRole="button"
            >
              <Card style={n.read ? styles.row : [styles.row, styles.rowUnread]}>
                <View
                  style={[
                    styles.rowIcon,
                    {
                      backgroundColor:
                        n.type === 'stock' ? c.warningLight :
                        n.type === 'expiry' ? c.errorLight :
                        n.type === 'sale' ? c.successLight :
                        n.type === 'security' ? c.infoLight : c.surfaceAlt,
                    },
                  ]}
                >
                  <Icon
                    name={TYPE_ICON[n.type]}
                    size={17}
                    color={
                      n.type === 'stock' ? c.warningText :
                      n.type === 'expiry' ? c.error :
                      n.type === 'sale' ? c.success :
                      n.type === 'security' ? c.info : c.textSecondary
                    }
                  />
                  {!n.read ? <View style={[styles.unreadDot, { backgroundColor: c.error }]} /> : null}
                </View>
                <View style={styles.rowTexts}>
                  <View style={styles.titleRow}>
                    <Text style={[styles.rowTitle, { color: c.text }]} numberOfLines={1}>{n.title}</Text>
                    <Text style={[styles.time, { color: c.textDisabled }]}>{timeAgo(n.at)}</Text>
                  </View>
                  <Text style={[styles.rowSub, { color: c.textSecondary }]} numberOfLines={2}>{n.message}</Text>
                </View>
              </Card>
            </Pressable>
          )}
          ListEmptyComponent={
            <EmptyState icon="bell" title="No notifications" message="Alerts about stock, expiry and payments will show here." />
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  markAll: {
    fontSize: 12.5,
    fontWeight: '700',
  },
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
    paddingBottom: 32,
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
  },
  rowUnread: {
    borderColor: '#15803D',
  },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  rowTexts: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rowTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  time: {
    fontSize: 10.5,
    fontWeight: '500',
  },
  rowSub: {
    fontSize: 12,
    marginTop: 2,
    lineHeight: 16,
  },
});
