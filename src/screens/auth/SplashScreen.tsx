import React, { useEffect } from 'react';
import {
  ActivityIndicator,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AuthStackParamList } from '../../navigation/AuthNavigator';
import { useAppTheme } from '../../theme';
import { Logo } from '../../components/Logo';

type Props = NativeStackScreenProps<AuthStackParamList, 'Splash'>;

export const SplashScreen: React.FC<Props> = ({ navigation }) => {
  const { themeColors: colors } = useAppTheme();
  useEffect(() => {
    const timer = setTimeout(() => {
      navigation.replace('SignIn');
    }, 2200);
    return () => clearTimeout(timer);
  }, [navigation]);

  return (
    <View style={[styles.container, { backgroundColor: colors.primaryDark }]}>
      <StatusBar barStyle="light-content" />
      <Logo size={104} withCard />
      <Text style={[styles.appName, { color: colors.textOnPrimary }]}>Pharmatech POS</Text>
      <Text style={[styles.tagline, { color: colors.textOnPrimary }]}>
        Smart Pharmacy Management
      </Text>
      <View style={styles.loader}>
        <ActivityIndicator size="small" color={colors.textOnPrimary} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appName: {
    marginTop: 24,
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  tagline: {
    marginTop: 6,
    fontSize: 15,
    opacity: 0.85,
  },
  loader: {
    marginTop: 40,
  },
});
