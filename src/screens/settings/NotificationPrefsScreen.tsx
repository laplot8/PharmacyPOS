import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { SectionHeader } from '../../components/SectionHeader';
import { ToggleRow } from '../../components/ToggleRow';
import { KeyboardAwareScreen } from '../../components/KeyboardAwareScreen';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

interface GroupState {
  push: boolean;
  inApp: boolean;
}

const GROUPS: { key: string; title: string; description: string }[] = [
  { key: 'stock', title: 'Low Stock', description: 'Items falling below their minimum level' },
  { key: 'expiry', title: 'Expiry Alerts', description: 'Batches approaching or past expiry' },
  { key: 'payment', title: 'Payments', description: 'Supplier dues and payment confirmations' },
  { key: 'sale', title: 'Sales Activity', description: 'Completed invoices and refunds' },
  { key: 'security', title: 'Security', description: 'New device logins and lockouts' },
];

export const NotificationPrefsScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const toast = useToast();
  const [state, setState] = useState<Record<string, GroupState>>(() =>
    Object.fromEntries(
      GROUPS.map((g) => [g.key, { push: true, inApp: g.key !== 'sale' }]),
    ),
  );

  const dirty = useMemo(
    () => GROUPS.some((g) => !state[g.key]?.push || state[g.key]?.inApp),
    [state],
  );

  const setGroup = (key: string, patch: Partial<GroupState>) =>
    setState((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title="Notification Settings" onBack={() => navigation.goBack()} />
      <KeyboardAwareScreen topSpacing={12} bottomSpacing={24} includeTopInset={false}>
        {GROUPS.map((g) => (
          <Card key={g.key} style={styles.card}>
            <SectionHeader title={g.title} />
            <Text style={[styles.groupDesc, { color: c.textSecondary }]}>{g.description}</Text>
            <ToggleRow
              label="Push notifications"
              description="Delivered even when the app is closed"
              value={state[g.key]?.push ?? true}
              onChange={(v) => setGroup(g.key, { push: v })}
            />
            <ToggleRow
              label="In-app alerts"
              description="Shown in the notification center"
              value={state[g.key]?.inApp ?? true}
              onChange={(v) => setGroup(g.key, { inApp: v })}
            />
          </Card>
        ))}

        <Button
          title={dirty ? 'Save Preferences' : 'Saved'}
          disabled={!dirty}
          onPress={() => {
            toast.show('Notification preferences saved');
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
  groupDesc: {
    fontSize: 12,
    marginBottom: 6,
  },
});
