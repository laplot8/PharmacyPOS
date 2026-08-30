import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { SectionHeader } from '../../components/SectionHeader';
import { ToggleRow } from '../../components/ToggleRow';
import { KeyboardAwareScreen } from '../../components/KeyboardAwareScreen';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const SecurityScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const toast = useToast();
  const [sessionTimeout, setSessionTimeout] = useState('30');
  const [minPassword, setMinPassword] = useState('8');
  const [strongPassword, setStrongPassword] = useState(true);
  const [twoFactor, setTwoFactor] = useState(false);
  const [lockAttempts, setLockAttempts] = useState('5');
  const [auditAuth, setAuditAuth] = useState(true);

  const dirty = useMemo(
    () =>
      sessionTimeout !== '30' ||
      minPassword !== '8' ||
      !strongPassword ||
      twoFactor ||
      lockAttempts !== '5' ||
      !auditAuth,
    [sessionTimeout, minPassword, strongPassword, twoFactor, lockAttempts, auditAuth],
  );

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title="Security" subtitle="Applies to every account" onBack={() => navigation.goBack()} />
      <KeyboardAwareScreen topSpacing={12} bottomSpacing={24} includeTopInset={false}>
        <Card style={styles.card}>
          <SectionHeader title="Sessions" />
          <Input
            label="Auto Sign-out After (minutes idle)"
            value={sessionTimeout}
            onChangeText={(t) => setSessionTimeout(t.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            leftIcon="clock"
          />
          <ToggleRow
            label="Two-factor authentication (email OTP)"
            description="Adds a one-time code on every new device sign-in"
            value={twoFactor}
            onChange={setTwoFactor}
          />
          <View style={styles.inputGap}>
            <Input
              label="Lock Account After Failed Attempts"
              value={lockAttempts}
              onChangeText={(t) => setLockAttempts(t.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              leftIcon="lock"
            />
          </View>
        </Card>

        <Card style={styles.card}>
          <SectionHeader title="Password Policy" />
          <Input
            label="Minimum Password Length"
            value={minPassword}
            onChangeText={(t) => setMinPassword(t.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            leftIcon="lock"
          />
          <ToggleRow
            label="Require strong passwords"
            description="At least one uppercase letter, number and symbol"
            value={strongPassword}
            onChange={setStrongPassword}
          />
          <ToggleRow
            label="Log all sign-ins to audit trail"
            description="Failed attempts are always logged"
            value={auditAuth}
            onChange={setAuditAuth}
          />
        </Card>

        <Button
          title={dirty ? 'Save Security Settings' : 'Saved'}
          disabled={!dirty}
          onPress={() => {
            toast.show('Security settings saved');
            navigation.goBack();
          }}
        />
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
  inputGap: {
    marginTop: 6,
  },
});
