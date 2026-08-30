import React, { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInputInstance, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { Avatar } from '../../components/Avatar';
import { SectionHeader } from '../../components/SectionHeader';
import { StatusPill } from '../../components/StatusPill';
import { Icon } from '../../components/Icon';
import { KeyboardAwareScreen } from '../../components/KeyboardAwareScreen';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../auth/AuthContext';
import { MainStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const MyProfileScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const toast = useToast();
  const { user, updateProfile } = useAuth();
  const phoneRef = useRef<TextInputInstance>(null);

  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [saving, setSaving] = useState(false);

  const dirty = useMemo(
    () => (user ? name !== user.name || phone !== user.phone : false),
    [name, phone, user],
  );

  if (!user) return null;

  const save = async () => {
    const next: typeof errors = {};
    if (!name.trim()) next.name = 'Name is required';
    if (!phone.trim()) next.phone = 'Phone is required';
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    setSaving(true);
    try {
      await updateProfile({ name: name.trim(), phone: phone.trim() });
      toast.show('Profile updated');
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Could not update profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title="My Profile" onBack={() => navigation.goBack()} />
      <KeyboardAwareScreen topSpacing={12} bottomSpacing={24} includeTopInset={false}>
        <Card style={styles.profileCard}>
          <Avatar name={user.name} size={56} tone={user.role === 'admin' ? 'info' : 'primary'} />
          <View style={styles.profileTexts}>
            <Text style={[styles.profileName, { color: c.text }]}>{user.name}</Text>
            <Text style={[styles.profileEmail, { color: c.textSecondary }]}>{user.email}</Text>
            <StatusPill
              status={user.role === 'admin' ? 'info' : 'success'}
              label={user.role === 'admin' ? 'Administrator' : 'Cashier'}
              withDot={false}
            />
          </View>
        </Card>

        <Card style={styles.card}>
          <SectionHeader title="Personal Info" />
          <Input
            label="Full Name"
            required
            value={name}
            onChangeText={setName}
            leftIcon="user"
            error={errors.name}
            returnKeyType="next"
            onSubmitEditing={() => phoneRef.current?.focus()}
            submitBehavior="submit"
          />
          <Input
            ref={phoneRef}
            label="Phone"
            required
            value={phone}
            onChangeText={setPhone}
            leftIcon="phone"
            keyboardType="phone-pad"
            error={errors.phone}
          />
          <View style={[styles.readonlyRow, { backgroundColor: c.surfaceAlt }]}>
            <Icon name="mail" size={16} color={c.textSecondary} />
            <Text style={[styles.readonlyLabel, { color: c.textSecondary }]}>Email</Text>
            <Text style={[styles.readonlyValue, { color: c.text }]} numberOfLines={1}>{user.email}</Text>
          </View>
          <View style={[styles.readonlyRow, styles.readonlyLast]}>
            <Icon name="shield" size={16} color={c.textSecondary} />
            <Text style={[styles.readonlyLabel, { color: c.textSecondary }]}>Role</Text>
            <Text style={[styles.readonlyValue, { color: c.text }]}>{user.role === 'admin' ? 'Administrator' : 'Cashier'}</Text>
          </View>
        </Card>

        <Card style={styles.card}>
          <SectionHeader title="Security" />
          <Pressable
            style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}
            onPress={() => navigation.navigate('ChangePassword')}
            accessibilityRole="button"
          >
            <Icon name="lock" size={17} color={c.primary} />
            <Text style={[styles.linkText, { color: c.text }]}>Change Password</Text>
            <Icon name="chevron-right" size={16} color={c.textDisabled} />
          </Pressable>
        </Card>

        <Button
          title={dirty ? 'Save Changes' : 'Saved'}
          disabled={!dirty}
          loading={saving}
          onPress={save}
        />
      </KeyboardAwareScreen>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    padding: 15,
    marginBottom: 14,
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
  card: {
    padding: 16,
    marginBottom: 14,
  },
  readonlyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 10,
    padding: 12,
    marginTop: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(226, 232, 240, 0.7)',
  },
  readonlyLabel: {
    fontSize: 13,
    width: 48,
  },
  readonlyValue: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    textAlign: 'right',
  },
  readonlyLast: {
    borderBottomWidth: 0,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
  },
  pressed: {
    opacity: 0.6,
  },
  linkText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
});
