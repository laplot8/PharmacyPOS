import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../../theme';
import { AppModal } from '../../components/AppModal';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { upsertCustomer } from '../../data/store';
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
  const [notes, setNotes] = useState(customer?.notes ?? '');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [saving, setSaving] = useState(false);

  // Reset fields whenever the modal opens with a different customer
  React.useEffect(() => {
    if (visible) {
      setName(customer?.name ?? '');
      setPhone(customer?.phone ?? '');
      setEmail(customer?.email ?? '');
      setAddress(customer?.address ?? '');
      setNotes(customer?.notes ?? '');
      setErrors({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, customer?.id]);

  const save = () => {
    const next: typeof errors = {};
    if (!name.trim()) next.name = 'Name is required';
    if (!phone.trim()) next.phone = 'Phone is required';
    else if (!isValidPhone(phone)) next.phone = 'Enter a valid phone number';
    if (email.trim() && !isValidEmail(email)) next.email = 'Enter a valid email';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSaving(true);
    setTimeout(() => {
      const saved = upsertCustomer({
        id: customer?.id,
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
        address: address.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      toast.show(customer ? 'Customer updated' : 'Customer added');
      setSaving(false);
      onClose();
      onSaved?.(saved);
    }, 700);
  };

  return (
    <AppModal visible={visible} onClose={onClose}>
      <Text style={[styles.title, { color: c.text }]}>
        {customer ? 'Edit Customer' : 'New Customer'}
      </Text>
      <Input label="Full Name" required value={name} onChangeText={setName} leftIcon="user" placeholder="Customer name" error={errors.name} />
      <Input label="Phone" required value={phone} onChangeText={setPhone} leftIcon="phone" placeholder="03XX-XXXXXXX" keyboardType="phone-pad" error={errors.phone} />
      <Input label="Email" value={email} onChangeText={setEmail} leftIcon="mail" placeholder="Optional" keyboardType="email-address" autoCapitalize="none" error={errors.email} />
      <Input label="Address" value={address} onChangeText={setAddress} leftIcon="location" placeholder="Optional" />
      <Input label="Notes" value={notes} onChangeText={setNotes} placeholder="Allergies, preferences..." multiline style={styles.multiline} />
      <View style={styles.actions}>
        <Button title="Save" onPress={save} loading={saving} />
        <Button title="Cancel" variant="ghost" onPress={onClose} />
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
  multiline: {
    height: 72,
    paddingTop: 14,
    textAlignVertical: 'top',
  },
  actions: {
    gap: 8,
    marginTop: 4,
  },
});
