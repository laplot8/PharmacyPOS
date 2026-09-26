import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../theme';
import { Icon } from './Icon';

interface DataRowProps {
  label: string;
  value?: string;
  onPress?: () => void;
  valueColor?: string;
  valueWeight?: '400' | '500' | '600' | '700' | '800';
}

/** Simple label/value row used across detail screens. */
export const DataRow: React.FC<DataRowProps> = ({ label, value, onPress, valueColor, valueWeight = '600' }) => {
  const { themeColors: c } = useAppTheme();
  if (!value && !onPress) return null;
  const content = (
    <View style={styles.row}>
      <Text style={[styles.label, { color: c.textSecondary }]}>{label}</Text>
      <Text
        style={[styles.value, { color: valueColor ?? c.text, fontWeight: valueWeight }]}
        numberOfLines={2}
      >
        {value}
      </Text>
      {onPress ? <Icon name="chevron-right" size={16} color={c.textDisabled} /> : null}
    </View>
  );
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value ?? 'Open details'}`}
      >
        {content}
      </Pressable>
    );
  }
  return content;
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 9,
    gap: 16,
  },
  label: {
    fontSize: 13.5,
    flexShrink: 0,
  },
  value: {
    fontSize: 14,
    textAlign: 'right',
    flex: 1,
  },
});
