import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../theme';
import { Icon, IconName } from './Icon';

interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
  count?: number;
}

export const Chip: React.FC<ChipProps> = ({ label, selected = false, onPress, icon, count }) => {
  const { themeColors: c } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? c.primary : c.surface,
          borderColor: selected ? c.primary : c.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
      hitSlop={4}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={typeof count === 'number' ? `${label}, ${count}` : label}
      accessibilityState={{ selected }}
    >
      {icon ? <Icon name={icon} size={14} color={selected ? c.textOnPrimary : c.textSecondary} /> : null}
      <Text style={[styles.label, { color: selected ? c.textOnPrimary : c.textSecondary }]}>
        {label}
        {typeof count === 'number' ? ` (${count})` : ''}
      </Text>
    </Pressable>
  );
};

export const ChipRow: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <View style={styles.row}>{children}</View>
);

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 44,
    paddingHorizontal: 13,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
});
