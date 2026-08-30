import React, { useEffect, useRef } from 'react';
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
import { useAuth } from '../../auth/AuthContext';

type Props = NativeStackScreenProps<AuthStackParamList, 'Splash'>;

const MIN_DISPLAY_MS = 900;

/**
 * Doubles as the auto-login screen: stays up while `AuthContext` validates a
 * persisted token against `/auth/me`. If that resolves to a real user,
 * `RootNavigator` swaps the whole stack to the Main app on its own (no
 * navigation call needed here) — this screen only navigates itself to
 * SignIn once auth finishes initializing and no session was restored.
 * A short minimum display time avoids an instant flash on a fast/cached check.
 */
export const SplashScreen: React.FC<Props> = ({ navigation }) => {
  const { themeColors: colors } = useAppTheme();
  const { initializing, user } = useAuth();
  const mountedAt = useRef(Date.now());

  useEffect(() => {
    if (initializing) return;
    if (user) return; // RootNavigator will swap to the Main app automatically.

    const elapsed = Date.now() - mountedAt.current;
    const timer = setTimeout(() => navigation.replace('SignIn'), Math.max(0, MIN_DISPLAY_MS - elapsed));
    return () => clearTimeout(timer);
  }, [initializing, user, navigation]);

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
