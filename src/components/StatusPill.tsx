import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../theme';

export type PillStatus = 'success' | 'warning' | 'error' | 'info' | 'neutral' | 'active' | 'inactive';

interface StatusPillProps {
  status: PillStatus;
  label: string;
  withDot?: boolean;
}

export const StatusPill: React.FC<StatusPillProps> = ({ status, label, withDot = true }) => {
  const { themeColors: c } = useAppTheme();
  const map: Record<PillStatus, { bg: string; fg: string; dot: string }> = {
    success: { bg: c.successLight, fg: c.success, dot: c.success },
    active: { bg: c.successLight, fg: c.success, dot: c.success },
    warning: { bg: c.warningLight, fg: c.warningText, dot: c.warning },
    error: { bg: c.errorLight, fg: c.error, dot: c.error },
    info: { bg: c.infoLight, fg: c.info, dot: c.info },
    neutral: { bg: c.surfaceAlt, fg: c.textSecondary, dot: c.textDisabled },
    inactive: { bg: c.surfaceAlt, fg: c.textSecondary, dot: c.textDisabled },
  };
  const colors = map[status];
  return (
    <View style={[styles.pill, { backgroundColor: colors.bg }]}>
      {withDot ? <View style={[styles.dot, { backgroundColor: colors.dot }]} /> : null}
      <Text style={[styles.label, { color: colors.fg }]} numberOfLines={1}>{label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
  },
});
