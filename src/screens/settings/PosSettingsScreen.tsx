import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { SectionHeader } from '../../components/SectionHeader';
import { ToggleRow } from '../../components/ToggleRow';
import { EmptyState } from '../../components/EmptyState';
import { KeyboardAwareScreen } from '../../components/KeyboardAwareScreen';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';
import { useApiOnce } from '../../api/hooks';
import { getPharmacySettings, updatePharmacySettings, PharmacySettingsFull } from '../../api/settings.api';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const PosSettingsScreen: React.FC = () => {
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
        <AppHeader title="POS Settings" onBack={() => navigation.goBack()} />
        <EmptyState icon="alert-circle" title="Couldn't load settings" message={error} actionLabel="Retry" onAction={reload} />
      </View>
    );
  }

  return <PosSettingsForm initial={settings} />;
};

const PosSettingsForm: React.FC<{ initial: PharmacySettingsFull }> = ({ initial }) => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const toast = useToast();
  const [allowNegative, setAllowNegative] = useState(initial.allowNegativeStock);
  const [saving, setSaving] = useState(false);

  const dirty = allowNegative !== initial.allowNegativeStock;

  const save = async () => {
    setSaving(true);
    try {
      await updatePharmacySettings({ allowNegativeStock: allowNegative });
      toast.show('POS settings saved');
      navigation.goBack();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Could not save settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title="POS Settings" onBack={() => navigation.goBack()} />
      <KeyboardAwareScreen topSpacing={12} bottomSpacing={24} includeTopInset={false}>
        <Card style={styles.card}>
          <SectionHeader title="Checkout Behavior" />
          <ToggleRow
            label="Allow negative stock at POS"
            description="Permit selling when on-hand quantity reaches zero"
            value={allowNegative}
            onChange={setAllowNegative}
          />
        </Card>

        <Button
          title={dirty ? 'Save Settings' : 'Saved'}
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
  center: { alignItems: 'center', justifyContent: 'center' },
  errorText: { textAlign: 'center', paddingHorizontal: 24, paddingTop: 24 },
  card: {
    padding: 16,
    marginBottom: 14,
  },
});
