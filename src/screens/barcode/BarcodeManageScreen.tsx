import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Icon } from '../../components/Icon';
import { MainStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

/**
 * Coming Soon (Week 3 Day 21): real barcode assignment/lookup isn't backed by
 * the API yet (the plan scopes Barcode as UI-only through the 3 weeks). This
 * used to browse the Week-1 mock medicines array directly, which had already
 * gone stale next to the real catalog once every other screen moved onto the
 * live API — better to say so plainly than show a list that quietly
 * disagrees with the real Medicines screen.
 */
export const BarcodeManageScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title="Barcode Management" onBack={() => navigation.goBack()} />
      <View style={styles.body}>
        <View style={[styles.iconWrap, { backgroundColor: c.surfaceAlt }]}>
          <Icon name="barcode" size={40} color={c.textDisabled} />
        </View>
        <Text style={[styles.title, { color: c.text }]}>Coming Soon</Text>
        <Text style={[styles.subtitle, { color: c.textSecondary }]}>
          Barcode scanning, assignment and label printing aren't wired up yet — POS uses manual
          search for now.
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  iconWrap: {
    width: 92,
    height: 92,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 8,
  },
});
