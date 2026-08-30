import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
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

export const PreferencesScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const toast = useToast();
  const [language, setLanguage] = useState('en');
  const [dateFormat, setDateFormat] = useState('DD/MM/YYYY');
  const [haptics, setHaptics] = useState(true);
  const [sounds, setSounds] = useState(true);

  const dirty = useMemo(
    () => language !== 'en' || dateFormat !== 'DD/MM/YYYY' || !haptics || !sounds,
    [language, dateFormat, haptics, sounds],
  );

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
          onPress={() => {
            toast.show('Preferences saved');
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
