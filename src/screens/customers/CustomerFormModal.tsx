import React, { useRef, useState } from 'react';
import { StyleSheet, Text, TextInputInstance, View } from 'react-native';
import { useAppTheme } from '../../theme';
import { AppModal } from '../../components/AppModal';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { createCustomer, updateCustomer } from '../../api/customers.api';
import { isValidEmail, isValidPhone } from '../../utils/validators';
import { Customer } from '../../types';
import { useToast } from '../../components/Toast';

interface CustomerFormModalProps {
  visible: boolean;
  customer?: Customer;
  onClose: () => void;
  onSaved?: (customer: Customer) => void;
}

/** Add / edit customer form in a modal — shared by Customers module. */
export const CustomerFormModal: React.FC<CustomerFormModalProps> = ({
  visible, customer, onClose, onSaved,
}) => {
  const { themeColors: c } = useAppTheme();
  const toast = useToast();
  const [name, setName] = useState(customer?.name ?? '');
  const [phone, setPhone] = useState(customer?.phone ?? '');
  const [email, setEmail] = useState(customer?.email ?? '');
  const [address, setAddress] = useState(customer?.address ?? '');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [saving, setSaving] = useState(false);
  const phoneRef = useRef<TextInputInstance>(null);
  const emailRef = useRef<TextInputInstance>(null);
  const addressRef = useRef<TextInputInstance>(null);

  // Reset fields whenever the modal opens with a different customer
  React.useEffect(() => {
    if (visible) {
      setName(customer?.name ?? '');
      setPhone(customer?.phone ?? '');
      setEmail(customer?.email ?? '');
      setAddress(customer?.address ?? '');
      setErrors({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, customer?.id]);

  const save = async () => {
    const next: typeof errors = {};
    if (!name.trim()) next.name = 'Name is required';
    if (!phone.trim()) next.phone = 'Phone is required';
    else if (!isValidPhone(phone)) next.phone = 'Enter a valid phone number';
    if (email.trim() && !isValidEmail(email)) next.email = 'Enter a valid email';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSaving(true);
    try {
      const input = {
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
        address: address.trim() || undefined,
      };
      const saved = customer ? await updateCustomer(customer.id, input) : await createCustomer(input);
      toast.show(customer ? 'Customer updated' : 'Customer added');
      onClose();
      onSaved?.(saved);
    } catch (e) {
      setErrors({ name: e instanceof Error ? e.message : 'Could not save customer' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppModal visible={visible} onClose={onClose}>
      <Text style={[styles.title, { color: c.text }]}>
        {customer ? 'Edit Customer' : 'New Customer'}
      </Text>
      <Input
        label="Full Name"
        required
        value={name}
        onChangeText={setName}
        leftIcon="user"
        placeholder="Customer name"
        error={errors.name}
        returnKeyType="next"
        onSubmitEditing={() => phoneRef.current?.focus()}
      />
      <Input
        ref={phoneRef}
        label="Phone"
        required
        value={phone}
        onChangeText={setPhone}
        leftIcon="phone"
        placeholder="03XX-XXXXXXX"
        keyboardType="phone-pad"
        error={errors.phone}
        returnKeyType="next"
        onSubmitEditing={() => emailRef.current?.focus()}
      />
      <Input
        ref={emailRef}
        label="Email"
        value={email}
        onChangeText={setEmail}
        leftIcon="mail"
        placeholder="Optional"
        keyboardType="email-address"
        autoCapitalize="none"
        error={errors.email}
        returnKeyType="next"
        onSubmitEditing={() => addressRef.current?.focus()}
      />
      <Input
        ref={addressRef}
        label="Address"
        value={address}
        onChangeText={setAddress}
        leftIcon="location"
        placeholder="Optional"
        returnKeyType="done"
        onSubmitEditing={save}
      />
      <View style={styles.actions}>
        <Button title="Save" onPress={save} loading={saving} />
        <Button title="Cancel" variant="ghost" onPress={onClose} disabled={saving} />
      </View>
    </AppModal>
  );
};

const styles = StyleSheet.create({
  title: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
    marginBottom: 14,
  },
  actions: {
    gap: 8,
    marginTop: 4,
  },
});
