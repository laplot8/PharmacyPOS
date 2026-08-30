export const colors = {
  primary: '#15803D',
  primaryDark: '#166534',
  primaryLight: '#DCFCE7',
  secondary: '#22C55E',
  accent: '#0369A1',

  background: '#F0FDF4',
  surface: '#FFFFFF',
  surfaceAlt: '#F8FAFC',

  text: '#14532D',
  textSecondary: '#475569',
  textDisabled: '#94A3B8',
  textOnPrimary: '#FFFFFF',

  border: '#BBF7D0',
  divider: '#E2E8F0',

  error: '#DC2626',
  errorLight: '#FEE2E2',
  success: '#16A34A',
  successLight: '#DCFCE7',
  warning: '#F59E0B',
  warningLight: '#FEF3C7',
  warningText: '#B45309',
  info: '#0369A1',
  infoLight: '#E0F2FE',

  white: '#FFFFFF',
  black: '#000000',
};

export type ColorPalette = Record<keyof typeof colors, string>;

