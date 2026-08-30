import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { AuthNavigator } from './AuthNavigator';
import { MainNavigator } from './MainNavigator';
import { DrawerProvider, useDrawer } from './DrawerContext';
import { navigationRef } from './navigationRef';
import { useAuth } from '../auth/AuthContext';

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
      {user ? <MainNavigator /> : <AuthNavigator />}
    </NavigationContainer>
  );
};

/** Switches between the Auth stack and the Main (drawer) app based on the
 * mock auth state. Week 2 replaces AuthProvider internals with the real API. */
export const RootNavigator: React.FC = () => {
  return (
    <DrawerProvider>
      <Shell />
    </DrawerProvider>
  );
};
