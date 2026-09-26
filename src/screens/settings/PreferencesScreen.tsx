import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { SectionHeader } from '../../components/SectionHeader';
import { ToggleRow } from '../../components/ToggleRow';
import { Icon } from '../../components/Icon';
import { KeyboardAwareScreen } from '../../components/KeyboardAwareScreen';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

const DATE_FORMATS = [
  { key: 'DD/MM/YYYY', label: '28/08/2026' },
  { key: 'MM/DD/YYYY', label: '08/28/2026' },
  { key: 'YYYY-MM-DD', label: '2026-08-28' },
];

const LANGUAGES = [
  { key: 'en', label: 'English' },
  { key: 'ur', label: 'اردو (coming soon)' },
];

const STORAGE_KEY = '@pharmatech_pos/preferences';
const DEFAULTS = { language: 'en', dateFormat: 'DD/MM/YYYY', haptics: true, sounds: true };

export const PreferencesScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const toast = useToast();
  const [language, setLanguage] = useState(DEFAULTS.language);
  const [dateFormat, setDateFormat] = useState(DEFAULTS.dateFormat);
  const [haptics, setHaptics] = useState(DEFAULTS.haptics);
  const [sounds, setSounds] = useState(DEFAULTS.sounds);
  const [saved, setSaved] = useState(DEFAULTS);
  const [saving, setSaving] = useState(false);

  // Preferences are device-local (no backend field for these yet) — persisted via AsyncStorage so
  // "Save" is honest instead of only showing a success toast and discarding the choice on next visit.
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = { ...DEFAULTS, ...JSON.parse(raw) };
          setLanguage(parsed.language);
          setDateFormat(parsed.dateFormat);
          setHaptics(parsed.haptics);
          setSounds(parsed.sounds);
          setSaved(parsed);
        }
      } catch {
        // Corrupt or missing storage — fall back to defaults already set above.
      }
    })();
  }, []);

  const dirty = useMemo(
    () =>
      language !== saved.language ||
      dateFormat !== saved.dateFormat ||
      haptics !== saved.haptics ||
      sounds !== saved.sounds,
    [language, dateFormat, haptics, sounds, saved],
  );

  const save = async () => {
    const next = { language, dateFormat, haptics, sounds };
    setSaving(true);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setSaved(next);
      toast.show('Preferences saved');
      navigation.goBack();
    } catch {
      toast.show('Could not save preferences', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title="Preferences" onBack={() => navigation.goBack()} />
      <KeyboardAwareScreen topSpacing={12} bottomSpacing={24} includeTopInset={false}>
        <Card style={styles.card}>
          <SectionHeader title="Language" />
          <View style={styles.chips}>
            {LANGUAGES.map((l) => (
              <Pressable
                key={l.key}
                onPress={() => l.key === 'en' && setLanguage(l.key)}
                style={[
                 styles.langChip,
                  language === l.key ? styles.langChipActive : styles.langChipIdle,
                  l.key === 'en' ? styles.langChipEnabled : styles.langChipDisabled,
                ]}
                accessibilityRole="button"
                accessibilityState={{ selected: language === l.key }}
              >
                <Icon name="globe" size={15} color={language === l.key ? c.primary : c.textSecondary} />
                <Text style={[styles.langText, { color: language === l.key ? c.primaryDark : c.textSecondary }]}>{l.label}</Text>
              </Pressable>
            ))}
          </View>
        </Card>

        <Card style={styles.card}>
          <SectionHeader title="Date Format" />
          <View style={styles.chips}>
            {DATE_FORMATS.map((f) => (
              <Pressable
                key={f.key}
                onPress={() => setDateFormat(f.key)}
                style={[
                  styles.langChip,
                  {
                    borderColor: dateFormat === f.key ? c.primary : c.border,
                    backgroundColor: dateFormat === f.key ? c.primaryLight : c.surface,
                  },
                ]}
                accessibilityRole="button"
                accessibilityState={{ selected: dateFormat === f.key }}
              >
                <Text style={[styles.langText, { color: dateFormat === f.key ? c.primaryDark : c.textSecondary }]}>{f.label}</Text>
              </Pressable>
            ))}
          </View>
        </Card>

        <Card style={styles.card}>
          <SectionHeader title="Feedback" />
          <ToggleRow label="Haptic feedback" description="Subtle vibration on key actions" value={haptics} onChange={setHaptics} />
          <ToggleRow label="Interface sounds" description="Beep on scan success and sale completion" value={sounds} onChange={setSounds} />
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
  card: {
    padding: 16,
    marginBottom: 14,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  langChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderWidth: 1.5,
    borderRadius: 999,
    paddingVertical: 9,
    paddingHorizontal: 15,
  },
  langChipActive: {
    borderColor: '#15803D',
    backgroundColor: '#DCFCE7',
  },
  langChipIdle: {
    borderColor: '#BBF7D0',
    backgroundColor: '#FFFFFF',
  },
  langChipEnabled: {
    opacity: 1,
  },
  langChipDisabled: {
    opacity: 0.6,
  },
  langText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
