import React, { useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, TextInputInstance, View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { KeyboardAwareScreen } from '../../components/KeyboardAwareScreen';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';
import { Supplier } from '../../types';
import { isValidEmail, isValidPhone } from '../../utils/validators';
import { useApiOnce } from '../../api/hooks';
import { getSupplier, createSupplier, updateSupplier } from '../../api/suppliers.api';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const SupplierFormScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<MainStackParamList, 'SupplierForm'>>();
  const id = route.params?.id;
  const { data: editing, loading, error, reload } = useApiOnce(() => (id ? getSupplier(id) : Promise.resolve(undefined)), [id]);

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
        <AppHeader title="Supplier" onBack={() => navigation.goBack()} />
        <EmptyState icon="alert-circle" title="Couldn't load form" message={error} actionLabel="Retry" onAction={reload} />
      </View>
    );
  }

  return <SupplierFormInner editing={editing ?? undefined} />;
};

const SupplierFormInner: React.FC<{ editing?: Supplier }> = ({ editing }) => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const toast = useToast();

  const phoneRef = useRef<TextInputInstance>(null);
  const emailRef = useRef<TextInputInstance>(null);
  const contactRef = useRef<TextInputInstance>(null);

  const [name, setName] = useState(editing?.name ?? '');
  const [contactPerson, setContactPerson] = useState(editing?.contactPerson ?? '');
  const [phone, setPhone] = useState(editing?.phone ?? '');
  const [email, setEmail] = useState(editing?.email ?? '');
  const [address, setAddress] = useState(editing?.address ?? '');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const next: typeof errors = {};
    if (!name.trim()) next.name = 'Supplier name is required';
    if (!contactPerson.trim()) next.contactPerson = 'Contact person is required';
    if (!phone.trim()) next.phone = 'Phone is required';
    else if (!isValidPhone(phone)) next.phone = 'Enter a valid phone number';
    if (email.trim() && !isValidEmail(email)) next.email = 'Enter a valid email';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSaving(true);
    try {
      const input = {
        name: name.trim(),
        contactPerson: contactPerson.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
        address: address.trim() || undefined,
      };
      if (editing) await updateSupplier(editing.id, input);
      else await createSupplier(input);
      toast.show(editing ? 'Supplier updated' : 'Supplier added');
      navigation.goBack();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Could not save supplier', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title={editing ? 'Edit Supplier' : 'Add Supplier'} onBack={() => navigation.goBack()} />
      <KeyboardAwareScreen topSpacing={12} bottomSpacing={24} includeTopInset={false}>
        <Card style={styles.card}>
          <Input
            label="Supplier Name"
            required
            value={name}
            onChangeText={setName}
            placeholder="e.g. Martin Dow Traders"
            leftIcon="store"
            error={errors.name}
            returnKeyType="next"
            onSubmitEditing={() => contactRef.current?.focus()}
            submitBehavior="submit"
          />
          <Input
            ref={contactRef}
            label="Contact Person"
            required
            value={contactPerson}
            onChangeText={setContactPerson}
            placeholder="Full name"
            leftIcon="user"
            error={errors.contactPerson}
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
            placeholder="03XX-XXXXXXX"
            keyboardType="phone-pad"
            leftIcon="phone"
            error={errors.phone}
            returnKeyType="next"
            onSubmitEditing={() => emailRef.current?.focus()}
            submitBehavior="submit"
          />
          <Input
            ref={emailRef}
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="orders@supplier.com"
            keyboardType="email-address"
            autoCapitalize="none"
            leftIcon="mail"
            error={errors.email}
            returnKeyType="done"
          />
        </Card>

        <Card style={styles.card}>
          <Input
            label="Address"
            value={address}
            onChangeText={setAddress}
            placeholder="Warehouse / office address"
            leftIcon="location"
            multiline
            style={styles.multiline}
          />
        </Card>

        <View style={styles.actions}>
          <Button title={editing ? 'Save Changes' : 'Add Supplier'} onPress={save} loading={saving} />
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
  multiline: {
    height: 84,
    paddingTop: 14,
    textAlignVertical: 'top',
  },
  actions: {
    marginTop: 2,
  },
});
