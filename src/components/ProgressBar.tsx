import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '../theme';

interface ProgressBarProps {
  /** 0..1 */
  value: number;
  height?: number;
  color?: string;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({ value, height = 6, color }) => {
  const { themeColors: c } = useAppTheme();
  const clamped = Math.max(0, Math.min(1, value));
  const fillColor =
    color ?? (clamped > 0.5 ? c.primary : clamped > 0.25 ? c.warning : c.error);
  return (
    <View style={[styles.track, { height, backgroundColor: c.divider }]}>
      <View
        style={[
          styles.fill,
          { backgroundColor: fillColor, width: `${Math.round(clamped * 100)}%` },
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  track: {
    borderRadius: 999,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
});
