/**
 * PharmacyPOS — React Native App
 * Week 1 complete UI: Auth flow + full main app (drawer, POS, inventory,
 * purchases, sales, reports, settings) running on the dummy data layer.
 */

import { StatusBar, I18nManager } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { RootNavigator } from './src/navigation/RootNavigator';
import { ThemeProvider } from './src/theme';
import { AuthProvider } from './src/auth/AuthContext';
import { ToastProvider } from './src/components/Toast';

// Force Left-To-Right layout so system language (e.g. Urdu/Arabic) doesn't flip app elements
I18nManager.allowRTL(false);
I18nManager.forceRTL(false);

function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <ToastProvider>
            <StatusBar barStyle="dark-content" />
            <RootNavigator />
          </ToastProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

export default App;
