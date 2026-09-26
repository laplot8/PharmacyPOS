import React, { useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, TextInput, TextInputInstance, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { SectionHeader } from '../../components/SectionHeader';
import { EmptyState } from '../../components/EmptyState';
import { KeyboardAwareScreen } from '../../components/KeyboardAwareScreen';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';
import { useApiOnce } from '../../api/hooks';
import { getPharmacySettings, updatePharmacySettings } from '../../api/settings.api';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const PharmacyProfileScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const { data: settings, loading, error, reload } = useApiOnce(getPharmacySettings);

  if (loading || !settings) {
    return (
      <View style={[styles.flex, styles.center, { backgroundColor: c.background }]}>
        <ActivityIndicator color={c.primary} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.flex, { backgroundColor: c.background }]}>
        <AppHeader title="Pharmacy Profile" onBack={() => navigation.goBack()} />
        <EmptyState icon="alert-circle" title="Couldn't load settings" message={error} actionLabel="Retry" onAction={reload} />
      </View>
    );
  }

  return <PharmacyProfileForm initial={settings} />;
};

const PharmacyProfileForm: React.FC<{ initial: Awaited<ReturnType<typeof getPharmacySettings>> }> = ({ initial }) => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const toast = useToast();

  const [name, setName] = useState(initial.pharmacyName);
  const [phone, setPhone] = useState(initial.phone ?? '');
  const [email, setEmail] = useState(initial.email ?? '');
  const [address, setAddress] = useState(initial.address ?? '');
  const [footer, setFooter] = useState(initial.receiptFooterNote ?? '');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [saving, setSaving] = useState(false);
  const phoneRef = useRef<TextInputInstance>(null);

  const dirty =
    name !== initial.pharmacyName ||
    phone !== (initial.phone ?? '') ||
    email !== (initial.email ?? '') ||
    address !== (initial.address ?? '') ||
    footer !== (initial.receiptFooterNote ?? '');

  const save = async () => {
    const next: typeof errors = {};
    if (!name.trim()) next.name = 'Pharmacy name is required';
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    setSaving(true);
    try {
      await updatePharmacySettings({
        pharmacyName: name.trim(),
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
        address: address.trim() || undefined,
        receiptFooterNote: footer.trim() || undefined,
      });
      toast.show('Pharmacy profile saved');
      navigation.goBack();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Could not save profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title="Pharmacy Profile" subtitle="Shown on receipts & invoices" onBack={() => navigation.goBack()} />
      <KeyboardAwareScreen topSpacing={12} bottomSpacing={24} includeTopInset={false}>
        <Card style={styles.card}>
          <SectionHeader title="Identity" />
          <Input
            label="Pharmacy Name"
            required
            value={name}
            onChangeText={setName}
            leftIcon="store"
            error={errors.name}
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
            keyboardType="phone-pad"
          />
          <Input label="Email" value={email} onChangeText={setEmail} leftIcon="mail" keyboardType="email-address" autoCapitalize="none" />
          <Input
            label="Address"
            value={address}
            onChangeText={setAddress}
            leftIcon="location"
            multiline
            style={styles.multiline}
          />
        </Card>

        <Card style={styles.card}>
          <SectionHeader title="Receipt Footer" />
          <TextInput
            style={[styles.footerInput, { borderColor: c.border, color: c.text, backgroundColor: c.surface }]}
            value={footer}
            onChangeText={setFooter}
            placeholder="Message printed at the bottom of receipts"
            placeholderTextColor={c.textDisabled}
            multiline
          />
        </Card>

        <Button title={dirty ? 'Save Changes' : 'Saved'} onPress={save} disabled={!dirty} loading={saving} />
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
  footerInput: {
    borderWidth: 1.5,
    borderRadius: 12,
    padding: 13,
    fontSize: 14,
    height: 76,
    textAlignVertical: 'top',
  },
});
