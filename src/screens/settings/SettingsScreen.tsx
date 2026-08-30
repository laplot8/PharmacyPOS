import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { MenuItem } from '../../components/MenuItem';
import { SectionHeader } from '../../components/SectionHeader';
import { Avatar } from '../../components/Avatar';
import { StatusPill } from '../../components/StatusPill';
import { useAuth } from '../../auth/AuthContext';
import { MainStackParamList } from '../../navigation/types';
import { useApi } from '../../api/hooks';
import { listNotifications } from '../../api/notifications.api';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const SettingsScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const { data } = useApi(async () => (await listNotifications(true)).unreadCount);

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader
        title="Settings"
        subtitle="Account, preferences & configuration"
        bellCount={data ?? 0}
        onBellPress={() => navigation.navigate('Notifications')}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Card style={styles.profileCard}>
          <Avatar name={user?.name ?? 'U'} size={52} tone={isAdmin ? 'info' : 'primary'} />
          <View style={styles.profileTexts}>
            <Text style={[styles.profileName, { color: c.text }]}>{user?.name}</Text>
            <Text style={[styles.profileEmail, { color: c.textSecondary }]} numberOfLines={1}>{user?.email}</Text>
            <StatusPill
              status={isAdmin ? 'info' : 'success'}
              label={isAdmin ? 'Administrator' : 'Cashier'}
              withDot={false}
            />
          </View>
        </Card>

        <SectionHeader title="Account" />
        <Card style={styles.group}>
          <MenuItem
            icon="user"
            title="My Profile"
            subtitle="Name, phone & password"
            onPress={() => navigation.navigate('MyProfile')}
          />
          <MenuItem
            icon="sliders"
            title="Preferences"
            subtitle="Language, date format & feedback"
            onPress={() => navigation.navigate('Preferences')}
          />
          <MenuItem
            icon="lock"
            title="Change Password"
            subtitle="Update your account password"
            onPress={() => navigation.navigate('ChangePassword')}
          />
          <MenuItem
            icon="bell"
            title="Notification Settings"
            subtitle="Choose what alerts you receive"
            onPress={() => navigation.navigate('NotificationPrefs')}
          />
        </Card>

        {isAdmin ? (
          <>
            <SectionHeader title="Administration" />
            <Card style={styles.group}>
              <MenuItem
                icon="store"
                title="Pharmacy Profile"
                subtitle="Name, address, license & contact"
                onPress={() => navigation.navigate('PharmacyProfile')}
              />
              <MenuItem
                icon="percent"
                title="Currency & Tax"
                subtitle="Display currency and tax rates"
                onPress={() => navigation.navigate('CurrencyTax')}
              />
              <MenuItem
                icon="cart"
                title="POS Settings"
                subtitle="Receipt footer, discounts & behavior"
                onPress={() => navigation.navigate('PosSettings')}
              />
              <MenuItem
                icon="inventory"
                title="Inventory Rules"
                subtitle="Low stock, expiry warnings & FEFO"
                onPress={() => navigation.navigate('InventorySettings')}
              />
              <MenuItem
                icon="shield"
                title="Security"
                subtitle="Session, password policy & 2FA"
                onPress={() => navigation.navigate('Security')}
              />
              <MenuItem
                icon="users"
                title="User Management"
                subtitle="Team accounts & roles"
                onPress={() => navigation.navigate('Users')}
              />
              <MenuItem
                icon="history"
                title="Audit Log"
                subtitle="Who changed what, and when"
                onPress={() => navigation.navigate('AuditLog')}
              />
            </Card>
          </>
        ) : null}

        <SectionHeader title="About" />
        <Card style={styles.group}>
          <MenuItem icon="info" title="Version" subtitle="Pharmatech POS · v1.0.0" />
          <MenuItem icon="help" title="Help & Support" subtitle="care@pharmatech.pk · 042-35778900" />
        </Card>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 10,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    padding: 15,
    marginBottom: 8,
  },
  profileTexts: {
    flex: 1,
    gap: 4,
  },
  profileName: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  profileEmail: {
    fontSize: 12.5,
  },
  group: {
    paddingVertical: 6,
    paddingHorizontal: 4,
    marginBottom: 8,
  },
});
