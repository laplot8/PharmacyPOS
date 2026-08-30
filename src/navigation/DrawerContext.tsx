import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

interface DrawerContextValue {
  visible: boolean;
  route: string;
  open: () => void;
  close: () => void;
  setRoute: (route: string) => void;
}

const DrawerContext = createContext<DrawerContextValue>({
  visible: false,
  route: 'Dashboard',
  open: () => {},
  close: () => {},
  setRoute: () => {},
});

/** Drives the custom app drawer (no react-navigation/drawer — core Animated
 * only, per project mandate). */
export const DrawerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [visible, setVisible] = useState(false);
  const [route, setRoute] = useState('Dashboard');

  const open = useCallback(() => setVisible(true), []);
  const close = useCallback(() => setVisible(false), []);

  const value = useMemo(
    () => ({ visible, route, open, close, setRoute }),
    [visible, route, open, close],
  );

  return <DrawerContext.Provider value={value}>{children}</DrawerContext.Provider>;
};

export const useDrawer = (): DrawerContextValue => useContext(DrawerContext);
