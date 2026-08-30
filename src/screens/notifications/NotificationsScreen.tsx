import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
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
import { markAllNotificationsRead, markNotificationRead, notifications } from '../../data/store';
import { timeAgo } from '../../utils/format';
import { AppNotification, NotificationType } from '../../types';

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
  const [snapshot, setSnapshot] = useState<AppNotification[]>(() =>
    [...notifications].sort((a, b) => b.at.localeCompare(a.at)),
  );

  const resync = () => setSnapshot([...notifications].sort((a, b) => b.at.localeCompare(a.at)));

  const rows = useMemo(
    () => (filter === 'all' ? snapshot : snapshot.filter((n) => n.type === filter)),
    [filter, snapshot],
  );

  const unread = snapshot.filter((n) => !n.read).length;

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader
        title="Notifications"
        subtitle={unread > 0 ? `${unread} unread` : 'All caught up'}
        onBack={() => navigation.goBack()}
        actions={
          unread > 0 ? (
            <Pressable onPress={() => { markAllNotificationsRead(); resync(); toast.show('All notifications marked read'); }} accessibilityRole="button">
              <Text style={[styles.markAll, { color: c.primary }]}>Mark all read</Text>
            </Pressable>
          ) : (
            <Pressable onPress={() => navigation.navigate('NotificationPrefs')} accessibilityRole="button" accessibilityLabel="Notification settings">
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
      <FlatList
        data={rows}
        keyExtractor={(n) => n.id}
        contentContainerStyle={styles.list}
        renderItem={({ item: n }) => (
          <Pressable
            onPress={() => {
              if (!n.read) {
                markNotificationRead(n.id);
                resync();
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
                    n.type === 'stock' ? c.warning :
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
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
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
