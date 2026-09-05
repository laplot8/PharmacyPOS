import React, { useRef, useState, useImperativeHandle } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextInputInstance,
  TextStyle,
  View,
  Pressable,
} from 'react-native';
import { useAppTheme } from '../theme';
import { Icon, IconName } from './Icon';

interface InputProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  leftIcon?: IconName;
  secureTextEntry?: boolean;
  error?: string;
  rightLabel?: string;
  onRightLabelPress?: () => void;
  /** Shows a red asterisk after the label to mark the field as mandatory. */
  required?: boolean;
  /** Extra styling for the text input itself (e.g. multiline height). */
  style?: TextStyle;
  /** React 19 ref-as-prop (no forwardRef needed). */
  ref?: React.Ref<TextInputInstance>;
}

export const Input = ({
  label,
  value,
  onChangeText,
  placeholder,
  leftIcon,
  secureTextEntry = false,
  error,
  rightLabel,
  onRightLabelPress,
  required = false,
  style,
  ref,
  ...rest
}: InputProps) => {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(secureTextEntry);
  const { themeColors: c } = useAppTheme();
  const internalRef = useRef<TextInputInstance>(null);

  useImperativeHandle(ref, () => internalRef.current!, []);

  const handleFocusInput = () => {
    internalRef.current?.focus();
  };

  const borderColor = error ? c.error : focused ? c.primary : c.border;

  return (
    <View style={styles.wrapper}>
      {label ? (
        <Pressable onPress={handleFocusInput} hitSlop={6}>
          <Text style={[styles.label, { color: c.text }]}>
            {label}
            {required ? <Text style={[styles.required, { color: c.error }]}> *</Text> : null}
          </Text>
        </Pressable>
      ) : null}
      <Pressable
        onPress={handleFocusInput}
        style={[styles.container, { borderColor, backgroundColor: c.surface }]}
      >
        {leftIcon ? (
          <Pressable onPress={handleFocusInput} style={styles.icon}>
            <Icon name={leftIcon} size={20} color={focused ? c.primary : c.textSecondary} />
          </Pressable>
        ) : null}
        <TextInput
          ref={internalRef}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={c.textDisabled}
          secureTextEntry={hidden}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[styles.input, { color: c.text }, style]}
          textAlignVertical="center"
          {...rest}
        />
        {secureTextEntry ? (
          <Pressable
            onPress={() => setHidden((v) => !v)}
            hitSlop={12}
            style={styles.iconRight}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
          >
            <Icon name={hidden ? 'eye-off' : 'eye'} size={20} color={c.textSecondary} />
          </Pressable>
        ) : null}
      </Pressable>
      {error || rightLabel ? (
        <View style={styles.footer}>
          {error ? (
            <Text style={[styles.error, { color: c.error }]} accessibilityRole="alert">
              {error}
            </Text>
          ) : (
            <View />
          )}
          {rightLabel ? (
            <Pressable onPress={onRightLabelPress} hitSlop={10} accessibilityRole="button">
              <Text style={[styles.rightLabel, { color: c.primary }]}>{rightLabel}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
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
  required: {
    fontWeight: '700',
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 54,
  },
  icon: {
    marginRight: 10,
    height: '100%',
    justifyContent: 'center',
  },
  iconRight: {
    marginLeft: 10,
    height: '100%',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  input: {
    flex: 1,
    height: '100%',
    fontSize: 16,
    paddingVertical: 0,
    includeFontPadding: false,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
    minHeight: 18,
    paddingHorizontal: 2,
  },
  error: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  rightLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
});
