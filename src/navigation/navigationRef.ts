import { createNavigationContainerRef } from '@react-navigation/native';
import { StackActions } from '@react-navigation/native';
import { MainStackParamList } from './types';

/** Global navigation ref so the custom drawer (and toasts) can navigate
 * from outside React components. */
export const navigationRef = createNavigationContainerRef<MainStackParamList>();

/** Pop the stack to root, then navigate to a drawer destination. */
export const navigateFromDrawer = (name: keyof MainStackParamList) => {
  if (!navigationRef.isReady()) return;
  if (navigationRef.canGoBack()) {
    navigationRef.dispatch(StackActions.popToTop());
  }
  (navigationRef.navigate as (n: keyof MainStackParamList) => void)(name);
};
