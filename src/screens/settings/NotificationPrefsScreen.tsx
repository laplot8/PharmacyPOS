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
import { getMyPreferences, updateMyPreferences, UserPreferences } from '../../api/settings.api';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const NotificationPrefsScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const { data: prefs, loading, error, reload } = useApiOnce(getMyPreferences);

  if (loading || !prefs) {
    return (
      <View style={[styles.flex, styles.center, { backgroundColor: c.background }]}>
        <ActivityIndicator color={c.primary} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.flex, { backgroundColor: c.background }]}>
        <AppHeader title="Notification Settings" onBack={() => navigation.goBack()} />
        <EmptyState icon="alert-circle" title="Couldn't load preferences" message={error} actionLabel="Retry" onAction={reload} />
      </View>
    );
  }

  return <NotificationPrefsForm initial={prefs} />;
};

const NotificationPrefsForm: React.FC<{ initial: UserPreferences }> = ({ initial }) => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const toast = useToast();
  const [prefs, setPrefs] = useState(initial);
  const [saving, setSaving] = useState(false);

  const dirty = (Object.keys(prefs) as (keyof UserPreferences)[]).some((k) => prefs[k] !== initial[k]);

  const save = async () => {
    setSaving(true);
    try {
      await updateMyPreferences(prefs);
      toast.show('Notification preferences saved');
      navigation.goBack();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Could not save preferences', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title="Notification Settings" onBack={() => navigation.goBack()} />
      <KeyboardAwareScreen topSpacing={12} bottomSpacing={24} includeTopInset={false}>
        <Card style={styles.card}>
          <SectionHeader title="Delivery" />
          <ToggleRow
            label="Push notifications"
            description="Delivered even when the app is closed"
            value={prefs.pushEnabled}
            onChange={(v) => setPrefs((p) => ({ ...p, pushEnabled: v }))}
          />
        </Card>

        <Card style={styles.card}>
          <SectionHeader title="Alert Categories" />
          <ToggleRow
            label="Low Stock"
            description="Items falling below their minimum level"
            value={prefs.notifyLowStock}
            onChange={(v) => setPrefs((p) => ({ ...p, notifyLowStock: v }))}
          />
          <ToggleRow
            label="Expiry Alerts"
            description="Batches approaching or past expiry"
            value={prefs.notifyExpiry}
            onChange={(v) => setPrefs((p) => ({ ...p, notifyExpiry: v }))}
          />
          <ToggleRow
            label="Payments"
            description="Supplier dues and payment confirmations"
            value={prefs.notifyPaymentDue}
            onChange={(v) => setPrefs((p) => ({ ...p, notifyPaymentDue: v }))}
          />
          <ToggleRow
            label="Security"
            description="New device logins and lockouts"
            value={prefs.notifySecurity}
            onChange={(v) => setPrefs((p) => ({ ...p, notifySecurity: v }))}
          />
        </Card>

        <Button
          title={dirty ? 'Save Preferences' : 'Saved'}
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
