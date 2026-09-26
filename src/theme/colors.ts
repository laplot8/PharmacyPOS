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
  // Darkened from #94A3B8 (2.5:1 on white/background — fails WCAG AA) to
  // Tailwind slate-500, which clears 4.5:1 against surface/background while
  // still reading as visibly lighter than textSecondary. This token is also
  // used for genuinely-disabled UI (exempt from contrast rules) but is far
  // more often used for real content — timestamps, hints, meta text — so it
  // needs to meet the AA text threshold.
  textDisabled: '#64748B',
  textOnPrimary: '#FFFFFF',

  border: '#BBF7D0',
  divider: '#E2E8F0',

  // Darkened from #DC2626 (3.95:1 on errorLight, 4.83:1 on white — both fail
  // or barely-fail WCAG AA 4.5:1 for normal text) so status-pill/stat-value
  // text using this as a foreground color on errorLight/white passes AA.
  error: '#BE2323',
  errorLight: '#FEE2E2',
  // Darkened from #16A34A (3.0:1 on successLight, 3.3:1 on white — fails
  // WCAG AA 4.5:1 for normal text) for the same reason as `error` above.
  success: '#0E7A36',
  successLight: '#DCFCE7',
  warning: '#F59E0B',
  warningLight: '#FEF3C7',
  warningText: '#B45309',
  info: '#0369A1',
  infoLight: '#E0F2FE',

  white: '#FFFFFF',
  black: '#000000',
  textMuted: '#64748B',
  borderLight: '#E2E8F0',
};

export type ColorPalette = Record<keyof typeof colors, string>;

