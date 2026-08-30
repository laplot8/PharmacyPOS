import React, { useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, TextInputInstance, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { SectionHeader } from '../../components/SectionHeader';
import { KeyboardAwareScreen } from '../../components/KeyboardAwareScreen';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';
import { pharmacyInfo } from '../../data/store';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const PharmacyProfileScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const toast = useToast();

  const [name, setName] = useState(pharmacyInfo.name);
  const [phone, setPhone] = useState(pharmacyInfo.phone);
  const [email, setEmail] = useState(pharmacyInfo.email);
  const [address, setAddress] = useState(pharmacyInfo.address);
  const [license, setLicense] = useState(pharmacyInfo.license);
  const [footer, setFooter] = useState(pharmacyInfo.footer);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const phoneRef = useRef<TextInputInstance>(null);

  const dirty = useMemo(
    () =>
      name !== pharmacyInfo.name ||
      phone !== pharmacyInfo.phone ||
      email !== pharmacyInfo.email ||
      address !== pharmacyInfo.address ||
      license !== pharmacyInfo.license ||
      footer !== pharmacyInfo.footer,
    [name, phone, email, address, license, footer],
  );

  const save = () => {
    const next: typeof errors = {};
    if (!name.trim()) next.name = 'Pharmacy name is required';
    if (!phone.trim()) next.phone = 'Phone is required';
    if (!address.trim()) next.address = 'Address is required';
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    pharmacyInfo.name = name.trim();
    pharmacyInfo.phone = phone.trim();
    pharmacyInfo.email = email.trim();
    pharmacyInfo.address = address.trim();
    pharmacyInfo.license = license.trim();
    pharmacyInfo.footer = footer.trim();
    toast.show('Pharmacy profile saved');
    navigation.goBack();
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
            required
            value={phone}
            onChangeText={setPhone}
            leftIcon="phone"
            keyboardType="phone-pad"
            error={errors.phone}
          />
          <Input label="Email" value={email} onChangeText={setEmail} leftIcon="mail" keyboardType="email-address" autoCapitalize="none" />
          <Input
            label="Address"
            required
            value={address}
            onChangeText={setAddress}
            leftIcon="location"
            multiline
            style={styles.multiline}
            error={errors.address}
          />
        </Card>

        <Card style={styles.card}>
          <SectionHeader title="Compliance" />
          <Input
            label="DRAP / Drug License No."
            value={license}
            onChangeText={setLicense}
            leftIcon="shield"
          />
          <View style={[styles.note, { backgroundColor: c.surfaceAlt }]}>
            <Text style={[styles.noteText, { color: c.textSecondary }]}>
              The license number prints on every invoice as required by pharmacy regulations.
            </Text>
          </View>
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

        <Button title={dirty ? 'Save Changes' : 'Saved'} onPress={save} disabled={!dirty} />
      </KeyboardAwareScreen>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: {
    padding: 16,
    marginBottom: 14,
  },
  multiline: {
    height: 84,
    paddingTop: 14,
    textAlignVertical: 'top',
  },
  note: {
    borderRadius: 10,
    padding: 11,
  },
  noteText: {
    fontSize: 12,
    lineHeight: 17,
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
