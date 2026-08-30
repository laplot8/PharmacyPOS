import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Icon } from '../../components/Icon';
import { MainStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

/**
 * AI Prescription Assistant — Coming Soon placeholder (Week 3 Day 21: this
 * screen must exist and be reachable, but stay disabled/disconnected — real
 * OCR + AI detection is out of scope for the 3-week plan). Was a working
 * fake-analysis demo through Week 1/2; simplified here rather than left
 * wired to the mock data store, which would now conflict with the real
 * Prescription API the rest of this module uses.
 */
export const AiReviewScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<MainStackParamList, 'AiReview'>>();

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title="AI Analysis Review" onBack={() => navigation.goBack()} />
      <View style={styles.body}>
        <View style={[styles.iconWrap, { backgroundColor: c.surfaceAlt }]}>
          <Icon name="verified" size={40} color={c.textDisabled} />
        </View>
        <Text style={[styles.title, { color: c.text }]}>Coming Soon</Text>
        <Text style={[styles.subtitle, { color: c.textSecondary }]}>
          AI-assisted medicine detection from prescription images isn't available yet.
          {route.params?.prescriptionId ? ' Verify this prescription manually from its detail screen for now.' : ''}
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
