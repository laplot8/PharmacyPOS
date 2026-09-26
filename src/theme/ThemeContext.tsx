import React, { createContext, useContext, useMemo, useState } from 'react';
import { colors, ColorPalette } from './colors';

export type ThemeMode = 'system' | 'light' | 'dark';

interface ThemeContextValue {
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  isDark: boolean;
  themeColors: ColorPalette;
}

const ThemeContext = createContext<ThemeContextValue>({
  themeMode: 'light',
  setThemeMode: () => {},
  isDark: false,
  themeColors: colors,
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [themeMode, setThemeMode] = useState<ThemeMode>('light');

  // Dark mode is disabled for now — the app always renders in light mode,
  // regardless of the device/system setting.
  const isDark = false;
  const themeColors = colors;

  const value = useMemo(
    () => ({ themeMode, setThemeMode, isDark, themeColors }),
    [themeMode, isDark, themeColors]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useAppTheme = () => useContext(ThemeContext);
