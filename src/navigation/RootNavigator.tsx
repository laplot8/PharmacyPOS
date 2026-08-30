import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { AuthNavigator } from './AuthNavigator';
import { MainNavigator } from './MainNavigator';
import { DrawerProvider, useDrawer } from './DrawerContext';
import { navigationRef } from './navigationRef';
import { useAuth } from '../auth/AuthContext';
import { AppLockGate } from '../auth/AppLockGate';

const Shell: React.FC = () => {
  const { user } = useAuth();
  const { setRoute } = useDrawer();

  return (
    <NavigationContainer
      ref={navigationRef}
      onStateChange={() => {
        setRoute(navigationRef.getCurrentRoute()?.name ?? 'Dashboard');
      }}
    >
      {user ? (
        <AppLockGate>
          <MainNavigator />
        </AppLockGate>
      ) : (
        <AuthNavigator />
      )}
    </NavigationContainer>
  );
};

/** Switches between the Auth stack and the Main (drawer) app based on real auth state
 * (see auth/AuthContext.tsx). The authenticated tree is additionally gated by AppLockGate
 * (biometric/passcode re-lock after backgrounding — see auth/appLock.ts). */
export const RootNavigator: React.FC = () => {
  return (
    <DrawerProvider>
      <Shell />
    </DrawerProvider>
  );
};
