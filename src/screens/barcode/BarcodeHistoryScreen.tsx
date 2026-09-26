import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Icon } from '../../components/Icon';
import { MainStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

/** Coming Soon (Week 3 Day 21) — see BarcodeManageScreen for why this was simplified from its Week-1 fabricated job list. */
export const BarcodeHistoryScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title="Barcode History" onBack={() => navigation.goBack()} />
      <View style={styles.body}>
        <View style={[styles.iconWrap, { backgroundColor: c.surfaceAlt }]}>
          <Icon name="history" size={40} color={c.textDisabled} />
        </View>
        <Text style={[styles.title, { color: c.text }]}>Coming Soon</Text>
        <Text style={[styles.subtitle, { color: c.textSecondary }]}>
          Print job history isn't available in this build.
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
