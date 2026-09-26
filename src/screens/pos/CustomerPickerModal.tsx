import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInputInstance, View } from 'react-native';
import { useAppTheme } from '../../theme';
import { AppModal } from '../../components/AppModal';
import { Icon } from '../../components/Icon';
import { Button } from '../../components/Button';
import { SearchInput } from '../../components/SearchInput';
import { Input } from '../../components/Input';
import { Avatar } from '../../components/Avatar';
import { Customer } from '../../types';
import { listCustomers, createCustomer } from '../../api/customers.api';
import { isValidPhone } from '../../utils/validators';

interface CustomerPickerModalProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (customer: Customer | null) => void;
}

/** Customer search + inline add, used at POS checkout and in Customers module. */
export const CustomerPickerModal: React.FC<CustomerPickerModalProps> = ({
  visible, onClose, onSelect,
}) => {
  const { themeColors: c } = useAppTheme();
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({});
  const [saving, setSaving] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(false);
  const phoneRef = useRef<TextInputInstance>(null);

  useEffect(() => {
    if (!visible) return;
    setLoading(true);
    const handle = setTimeout(() => {
      listCustomers(query.trim() || undefined)
        .then(setCustomers)
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(handle);
  }, [visible, query]);

  const reset = () => {
    setQuery('');
    setAdding(false);
    setName('');
    setPhone('');
    setErrors({});
  };

  const close = () => {
    reset();
    onClose();
  };

  const saveNew = async () => {
    const next: typeof errors = {};
    if (!name.trim()) next.name = 'Name is required';
    if (!phone.trim()) next.phone = 'Phone is required';
    else if (!isValidPhone(phone)) next.phone = 'Enter a valid phone number';
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    setSaving(true);
    try {
      const created = await createCustomer({ name: name.trim(), phone: phone.trim() });
      reset();
      onSelect(created);
      onClose();
    } catch (e) {
      setErrors({ name: e instanceof Error ? e.message : 'Could not save customer' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppModal visible={visible} onClose={close}>
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: c.text }]}>
          {adding ? 'New Customer' : 'Select Customer'}
        </Text>
        <Pressable onPress={close} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close">
          <Icon name="close" size={20} color={c.textSecondary} />
        </Pressable>
      </View>

      {adding ? (
        <View>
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
            label="Phone Number"
            required
            value={phone}
            onChangeText={setPhone}
            leftIcon="phone"
            placeholder="03XX-XXXXXXX"
            keyboardType="phone-pad"
            error={errors.phone}
            returnKeyType="done"
            onSubmitEditing={saveNew}
          />
          <View style={styles.actions}>
            <Button title="Save & Select" onPress={saveNew} loading={saving} />
            <Button title="Cancel" variant="ghost" onPress={() => setAdding(false)} disabled={saving} />
          </View>
        </View>
      ) : (
        <View>
          <SearchInput value={query} onChangeText={setQuery} placeholder="Search name or phone..." />
          {loading ? <ActivityIndicator color={c.primary} style={styles.loading} /> : null}
          <FlatList
            data={customers}
            keyExtractor={(item) => item.id}
            style={styles.list}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <Pressable
                onPress={() => {
                  reset();
                  onSelect(item);
                  onClose();
                }}
                style={({ pressed }) => [styles.row, pressed && { backgroundColor: c.surfaceAlt }]}
                accessibilityRole="button"
              >
                <Avatar name={item.name} size={38} />
                <View style={styles.rowTexts}>
                  <Text style={[styles.rowTitle, { color: c.text }]}>{item.name}</Text>
                  <Text style={[styles.rowSub, { color: c.textSecondary }]}>{item.phone}</Text>
                </View>
                <Icon name="chevron-right" size={16} color={c.textDisabled} />
              </Pressable>
            )}
            ListEmptyComponent={
              <Text style={[styles.empty, { color: c.textSecondary }]}>No customers found</Text>
            }
          />
          <Pressable
            onPress={() => setAdding(true)}
            style={[styles.addRow, { borderColor: c.primary }]}
            accessibilityRole="button"
          >
            <Icon name="plus" size={18} color={c.primary} />
            <Text style={[styles.addText, { color: c.primary }]}>Add New Customer</Text>
          </Pressable>
        </View>
      )}
    </AppModal>
  );
};

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  list: {
    marginTop: 10,
    maxHeight: 320,
  },
  loading: {
    marginTop: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  rowTexts: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  rowSub: {
    fontSize: 12.5,
    marginTop: 1,
  },
  empty: {
    textAlign: 'center',
    paddingVertical: 20,
    fontSize: 13.5,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: 12,
    paddingVertical: 12,
    marginTop: 6,
  },
  addText: {
    fontSize: 14,
    fontWeight: '700',
  },
  actions: {
    gap: 8,
    marginTop: 4,
  },
});
