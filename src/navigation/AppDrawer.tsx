import React, { useEffect, useRef, useState } from 'react';
import {
  Animated, Easing, Platform, Pressable, ScrollView,
  StatusBar, StyleSheet, Text, useWindowDimensions, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../theme';
import { Icon, IconName } from '../components/Icon';
import { Logo } from '../components/Logo';
import { Avatar } from '../components/Avatar';
import { StatusPill } from '../components/StatusPill';
import { ConfirmModal } from '../components/ConfirmModal';
import { useDrawer } from './DrawerContext';
import { navigateFromDrawer } from './navigationRef';
import { MainStackParamList } from './types';
import { useAuth } from '../auth/AuthContext';
import { listNotifications } from '../api/notifications.api';
import { UserRole } from '../types';

interface DrawerItem {
  name: keyof MainStackParamList;
  label: string;
  icon: IconName;
  roles: UserRole[];
  badgeKey?: 'notifications';
}

interface DrawerSection {
  title: string;
  items: DrawerItem[];
}

const ALL: UserRole[] = ['owner', 'admin', 'manager', 'pharmacist', 'cashier'];
const ADMIN: UserRole[] = ['owner', 'admin', 'manager'];
const SAAS_ADMIN: UserRole[] = ['owner', 'admin'];

const SECTIONS: DrawerSection[] = [
  {
    title: 'Main',
    items: [
      { name: 'Dashboard', label: 'Dashboard', icon: 'grid', roles: ALL },
      { name: 'POS', label: 'Point of Sale', icon: 'cart', roles: ALL },
    ],
  },
  {
    title: 'SaaS & Workspace',
    items: [
      { name: 'OrganizationSelect', label: 'Switch Workspace', icon: 'briefcase', roles: ALL },
      { name: 'TeamMembers', label: 'Team Members', icon: 'users', roles: ADMIN },
      { name: 'BillingSubscription', label: 'Billing & Subscription', icon: 'credit-card', roles: SAAS_ADMIN },
      { name: 'SuperAdminDashboard', label: 'SaaS Platform Operations', icon: 'shield', roles: ['owner', 'admin'] },
    ],
  },
  {
    title: 'Catalog',
    items: [
      { name: 'Medicines', label: 'Medicines', icon: 'pharmacy', roles: ALL },
      { name: 'Catalog', label: 'Categories & Brands', icon: 'tag', roles: ADMIN },
    ],
  },
  {
    title: 'Inventory',
    items: [
      { name: 'Inventory', label: 'Inventory', icon: 'inventory', roles: ALL },
      { name: 'Batches', label: 'Batches', icon: 'layers', roles: ADMIN },
      { name: 'Expiry', label: 'Expiry Management', icon: 'clock', roles: ADMIN },
      { name: 'LowStock', label: 'Low Stock', icon: 'alert', roles: ADMIN },
      { name: 'BarcodeManage', label: 'Barcodes', icon: 'barcode', roles: ADMIN },
    ],
  },
  {
    title: 'Operations',
    items: [
      { name: 'Purchases', label: 'Purchases', icon: 'truck', roles: ADMIN },
      { name: 'Suppliers', label: 'Suppliers', icon: 'store', roles: ADMIN },
      { name: 'Customers', label: 'Customers', icon: 'user', roles: ALL },
      { name: 'Prescriptions', label: 'Prescriptions', icon: 'medical', roles: ALL },
      { name: 'Sales', label: 'Sales', icon: 'receipt', roles: ALL },
      { name: 'Returns', label: 'Returns', icon: 'undo', roles: ALL },
    ],
  },
  {
    title: 'Insights',
    items: [{ name: 'Reports', label: 'Reports', icon: 'chart', roles: ADMIN }],
  },
  {
    title: 'Administration',
    items: [
      { name: 'Users', label: 'User Management', icon: 'users', roles: ADMIN },
      { name: 'AuditLog', label: 'Audit Log', icon: 'history', roles: ADMIN },
      { name: 'Notifications', label: 'Notifications', icon: 'bell', roles: ALL, badgeKey: 'notifications' },
      { name: 'Settings', label: 'Settings', icon: 'settings', roles: ALL },
    ],
  },
];

export const AppDrawer: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const { visible, route, close } = useDrawer();
  const { user, signOut } = useAuth();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const drawerWidth = Math.min(windowWidth * 0.84, 320);
  const progress = useRef(new Animated.Value(0)).current;
  const [unread, setUnread] = useState(0);
  const [showSignOutModal, setShowSignOutModal] = useState(false);

  // Fetch the real unread count from the backend each time the drawer opens — this used to read
  // the frozen Week-1 mock `notifications` array via `unreadCount()` from `src/data/store.ts`,
  // which never reflected real API data (see MEMORY.md: that store is dead code post-Week-3
  // integration except for the "Coming Soon" barcode screens' decoration).
  useEffect(() => {
    if (!visible || !user) return;
    let cancelled = false;
    listNotifications(true)
      .then((res) => {
        if (!cancelled) setUnread(res.unreadCount);
      })
      .catch(() => {
        // Badge is a nice-to-have; a failed fetch just leaves the last known count.
      });
    return () => {
      cancelled = true;
    };
  }, [visible, user]);

  useEffect(() => {
    Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: 240,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [visible, progress]);

  const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [-drawerWidth, 0] });
  const scrimOpacity = progress.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });

  const handleNavigate = (name: keyof MainStackParamList) => {
    close();
    navigateFromDrawer(name);
  };

  return (
    <View style={[StyleSheet.absoluteFill, visible ? styles.overlayActive : styles.overlayIdle]}>
      <Animated.View style={[styles.scrim, { opacity: scrimOpacity }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close menu" />
      </Animated.View>

      <Animated.View
        style={[
          styles.panel,
          {
            width: drawerWidth,
            backgroundColor: c.surface,
            borderRightColor: c.border,
            paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight ?? 0) + 12 : insets.top + 12,
            transform: [{ translateX }],
          },
        ]}
      >
        <View style={styles.brandRow}>
          <Logo size={40} withCard />
          <View>
            <Text style={[styles.brandName, { color: c.text }]}>Pharmatech POS</Text>
            <Text style={[styles.brandSub, { color: c.textSecondary }]}>Smart Pharmacy Management</Text>
          </View>
        </View>

        <View style={[styles.userCard, { backgroundColor: c.background, borderColor: c.border }]}>
          <Avatar name={user?.name ?? 'U'} size={42} />
          <View style={styles.userTexts}>
            <Text style={[styles.userName, { color: c.text }]} numberOfLines={1}>{user?.name}</Text>
            <StatusPill
              status={user?.role === 'admin' ? 'info' : 'success'}
              label={user?.role === 'admin' ? 'Administrator' : 'Cashier'}
            />
          </View>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {SECTIONS.map((section) => {
            const items = section.items.filter((i) => user && i.roles.includes(user.role));
            if (items.length === 0) return null;
            return (
              <View key={section.title} style={styles.section}>
                <Text style={[styles.sectionTitle, { color: c.textDisabled }]}>{section.title}</Text>
                {items.map((item) => {
                  const active = route === item.name;
                  const badge = item.badgeKey === 'notifications' && unread > 0 ? unread : 0;
                  return (
                    <Pressable
                      key={item.name}
                      onPress={() => handleNavigate(item.name)}
                      style={({ pressed }) => [
                        styles.item,
                        { backgroundColor: active ? c.primaryLight : pressed ? c.background : 'transparent' },
                      ]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                    >
                      <Icon name={item.icon} size={19} color={active ? c.primary : c.textSecondary} />
                      <Text
                        style={[styles.itemLabel, { color: active ? c.primaryDark : c.text }]}
                        numberOfLines={1}
                      >
                        {item.label}
                      </Text>
                      {badge > 0 ? (
                        <View style={[styles.itemBadge, { backgroundColor: c.error }]}>
                          <Text style={styles.itemBadgeText}>{badge}</Text>
                        </View>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            );
          })}
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: c.border }]}>
          <Pressable
            style={({ pressed }) => [styles.signOut, pressed && styles.pressed]}
            onPress={() => setShowSignOutModal(true)}
            accessibilityRole="button"
            accessibilityLabel="Sign out"
          >
            <Icon name="logout" size={19} color={c.error} />
            <Text style={[styles.signOutText, { color: c.error }]}>Sign Out</Text>
          </Pressable>
        </View>
      </Animated.View>

      <ConfirmModal
        visible={showSignOutModal}
        title="Sign Out"
        message="Are you sure you want to sign out of your Pharmacy POS account?"
        variant="danger"
        confirmText="Sign Out"
        cancelText="Cancel"
        onCancel={() => setShowSignOutModal(false)}
        onConfirm={() => {
          setShowSignOutModal(false);
          close();
          signOut();
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  overlayActive: {
    pointerEvents: 'auto',
  },
  overlayIdle: {
    pointerEvents: 'none',
  },
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
  },
  panel: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    borderRightWidth: 1,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingTop: 6,
    paddingBottom: 14,
  },
  brandName: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  brandSub: {
    fontSize: 11,
    marginTop: 1,
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    marginHorizontal: 14,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  userTexts: {
    flex: 1,
    gap: 3,
  },
  userName: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  scroll: {
    flex: 1,
    marginTop: 10,
  },
  scrollContent: {
    paddingBottom: 12,
  },
  section: {
    paddingHorizontal: 14,
    marginTop: 10,
  },
  sectionTitle: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: 4,
    marginLeft: 12,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  itemLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
  itemBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  itemBadgeText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '800',
  },
  footer: {
    borderTopWidth: 1,
    padding: 14,
  },
  signOut: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  pressed: {
    backgroundColor: 'rgba(220, 38, 38, 0.06)',
  },
  signOutText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
