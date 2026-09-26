import React, { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { Checkbox } from '../../components/Checkbox';
import { Icon } from '../../components/Icon';
import { EmptyState } from '../../components/EmptyState';
import { KeyboardAwareScreen } from '../../components/KeyboardAwareScreen';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';
import { isValidEmail, isValidPhone } from '../../utils/validators';
import { AppUser, UserRole } from '../../types';
import { useApiOnce } from '../../api/hooks';
import { getUser, createUser, updateUser, setUserActive } from '../../api/users.api';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const UserFormScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<MainStackParamList, 'UserForm'>>();
  const id = route.params?.id;
  const { data: editing, loading, error, reload } = useApiOnce(() => (id ? getUser(id) : Promise.resolve(undefined)), [id]);

  if (loading) {
    return (
      <View style={[styles.flex, styles.center, { backgroundColor: c.background }]}>
        <ActivityIndicator color={c.primary} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.flex, { backgroundColor: c.background }]}>
        <AppHeader title="User" onBack={() => navigation.goBack()} />
        <EmptyState icon="alert-circle" title="Couldn't load form" message={error} actionLabel="Retry" onAction={reload} />
      </View>
    );
  }

  return <UserFormInner editing={editing ?? undefined} />;
};

const UserFormInner: React.FC<{ editing?: AppUser }> = ({ editing }) => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const toast = useToast();

  const emailRef = useRef<import('react-native').TextInputInstance>(null);
  const phoneRef = useRef<import('react-native').TextInputInstance>(null);
  const passwordRef = useRef<import('react-native').TextInputInstance>(null);

  const [name, setName] = useState(editing?.name ?? '');
  const [email, setEmail] = useState(editing?.email ?? '');
  const [phone, setPhone] = useState(editing?.phone ?? '');
  const [role, setRole] = useState<UserRole>(editing?.role ?? 'cashier');
  const [status, setStatus] = useState(editing ? editing.status === 'active' : true);
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const next: typeof errors = {};
    if (!name.trim()) next.name = 'Name is required';
    if (!editing) {
      if (!email.trim()) next.email = 'Email is required';
      else if (!isValidEmail(email)) next.email = 'Enter a valid email';
      if (!password || password.length < 8) next.password = 'Use at least 8 characters';
    }
    if (phone.trim() && !isValidPhone(phone)) next.phone = 'Enter a valid phone number';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSaving(true);
    try {
      if (editing) {
        await updateUser(editing.id, { name: name.trim(), phone: phone.trim() || undefined, role });
        if (status !== (editing.status === 'active')) {
          await setUserActive(editing.id, status);
        }
        toast.show('User updated');
      } else {
        await createUser({ name: name.trim(), email: email.trim().toLowerCase(), phone: phone.trim() || undefined, password, role });
        toast.show('User created');
      }
      navigation.goBack();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Could not save user', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title={editing ? 'Edit User' : 'Add User'} onBack={() => navigation.goBack()} />
      <KeyboardAwareScreen topSpacing={12} bottomSpacing={24} includeTopInset={false}>
        <Card style={styles.card}>
          <Input
            label="Full Name"
            required
            value={name}
            onChangeText={setName}
            leftIcon="user"
            placeholder="Team member name"
            error={errors.name}
            returnKeyType="next"
            onSubmitEditing={() => emailRef.current?.focus()}
            submitBehavior="submit"
          />
          <Input
            ref={emailRef}
            label="Email"
            required
            value={email}
            onChangeText={setEmail}
            leftIcon="mail"
            placeholder="user@pharmatech.pk"
            keyboardType="email-address"
            autoCapitalize="none"
            editable={!editing}
            error={errors.email}
            returnKeyType="next"
            onSubmitEditing={() => phoneRef.current?.focus()}
            submitBehavior="submit"
          />
          <Input
            ref={phoneRef}
            label="Phone"
            value={phone}
            onChangeText={setPhone}
            leftIcon="phone"
            placeholder="03XX-XXXXXXX"
            keyboardType="phone-pad"
            error={errors.phone}
            returnKeyType={editing ? 'done' : 'next'}
            onSubmitEditing={editing ? undefined : () => passwordRef.current?.focus()}
            submitBehavior={editing ? 'blurAndSubmit' : 'submit'}
          />
          {!editing ? (
            <Input
              ref={passwordRef}
              label="Temporary Password"
              required
              value={password}
              onChangeText={setPassword}
              leftIcon="lock"
              secureTextEntry
              placeholder="Min 8 characters — user changes on first login"
              error={errors.password}
              returnKeyType="done"
            />
          ) : null}
        </Card>

        <Card style={styles.card}>
          <Text style={[styles.label, { color: c.text }]}>Role</Text>
          <View style={styles.roleRow}>
            {(['admin', 'cashier'] as UserRole[]).map((r) => (
              <Pressable
                key={r}
                onPress={() => setRole(r)}
                style={[
                  styles.roleCard,
                  {
                    borderColor: role === r ? c.primary : c.border,
                    backgroundColor: role === r ? c.primaryLight : c.surface,
                  },
                ]}
                accessibilityRole="button"
                accessibilityState={{ selected: role === r }}
              >
                <Icon name={r === 'admin' ? 'shield' : 'user'} size={19} color={role === r ? c.primary : c.textSecondary} />
                <Text style={[styles.roleText, { color: role === r ? c.primaryDark : c.textSecondary }]}>
                  {r === 'admin' ? 'Administrator' : 'Cashier'}
                </Text>
                <Text style={[styles.roleSub, { color: c.textSecondary }]}>
                  {r === 'admin' ? 'Full access, reports & config' : 'POS, customers & prescriptions'}
                </Text>
              </Pressable>
            ))}
          </View>
          {editing ? (
            <View style={styles.statusRow}>
              <Checkbox checked={status} onPress={() => setStatus((v) => !v)} label="Account active (can sign in)" />
            </View>
          ) : null}
          {editing ? (
            <Button
              title="View Login & Activity History"
              variant="outline"
              onPress={() => editing && navigation.navigate('UserActivity', { id: editing.id })}
            />
          ) : null}
        </Card>

        <View style={styles.actions}>
          <Button title={editing ? 'Save Changes' : 'Create User'} onPress={save} loading={saving} />
        </View>
      </KeyboardAwareScreen>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  errorText: { textAlign: 'center', paddingHorizontal: 24, paddingTop: 24 },
  card: {
    padding: 16,
    marginBottom: 14,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 10,
    marginLeft: 2,
  },
  roleRow: {
    gap: 10,
  },
  roleCard: {
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 14,
    gap: 4,
  },
  roleText: {
    fontSize: 14.5,
    fontWeight: '700',
    marginTop: 4,
  },
  roleSub: {
    fontSize: 12,
  },
  statusRow: {
    marginTop: 14,
  },
  actions: {
    marginTop: 2,
    gap: 10,
  },
});
