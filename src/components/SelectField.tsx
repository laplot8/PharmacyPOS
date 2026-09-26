import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../theme';
import { Icon, IconName } from './Icon';

interface SelectFieldProps {
  label?: string;
  value?: string;
  placeholder?: string;
  onPress: () => void;
  required?: boolean;
  error?: string;
  leftIcon?: IconName;
  disabled?: boolean;
}

/** Read-only, pressable field that opens a SelectModal — used for picking
 * categories, suppliers, customers, etc. */
export const SelectField: React.FC<SelectFieldProps> = ({
  label, value, placeholder, onPress, required, error, leftIcon, disabled,
}) => {
  const { themeColors: c } = useAppTheme();
  const borderColor = error ? c.error : c.border;
  const handlePress = disabled ? undefined : onPress;

  return (
    <View style={styles.wrapper}>
      {label ? (
        <Pressable onPress={handlePress} hitSlop={6}>
          <Text style={[styles.label, { color: c.text }]}>
            {label}
            {required ? <Text style={[styles.requiredStar, { color: c.error }]}> *</Text> : null}
          </Text>
        </Pressable>
      ) : null}
      <Pressable
        onPress={handlePress}
        style={({ pressed }) => [
          styles.field,
          { borderColor, backgroundColor: c.surface, opacity: disabled ? 0.6 : pressed ? 0.9 : 1 },
        ]}
        accessibilityRole="button"
        accessibilityLabel={label ? `${label}${value ? `, ${value}` : ''}` : value || placeholder || 'Select'}
        accessibilityState={{ disabled }}
      >
        {leftIcon ? <Icon name={leftIcon} size={19} color={c.textSecondary} /> : null}
        <Text
          style={[styles.value, { color: value ? c.text : c.textDisabled }]}
          numberOfLines={1}
        >
          {value || placeholder}
        </Text>
        <Icon name="chevron-down" size={18} color={c.textSecondary} />
      </Pressable>
      {error ? <Text style={[styles.error, { color: c.error }]}>{error}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 12,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
    marginLeft: 2,
  },
  requiredStar: {
    fontWeight: '700',
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 54,
    gap: 10,
  },
  value: {
    flex: 1,
    fontSize: 15.5,
  },
  error: {
    fontSize: 12.5,
    fontWeight: '500',
    marginTop: 5,
    marginLeft: 2,
  },
});
