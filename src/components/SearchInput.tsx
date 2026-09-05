import React, { useRef } from 'react';
import { Pressable, StyleSheet, TextInput, TextInputProps, TextInputInstance } from 'react-native';
import { useAppTheme } from '../theme';
import { Icon } from './Icon';

interface SearchInputProps extends Omit<TextInputProps, 'value' | 'onChangeText'> {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
}

export const SearchInput: React.FC<SearchInputProps> = ({ value, onChangeText, placeholder, ...rest }) => {
  const { themeColors: c } = useAppTheme();
  const inputRef = useRef<TextInputInstance>(null);

  const handleFocus = () => {
    inputRef.current?.focus();
  };

  return (
    <Pressable
      onPress={handleFocus}
      style={[styles.container, { borderColor: c.border, backgroundColor: c.surface }]}
    >
      <Icon name="search" size={19} color={c.textSecondary} />
      <TextInput
        ref={inputRef}
        style={[styles.input, { color: c.text }]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={c.textDisabled}
        returnKeyType="search"
        autoCorrect={false}
        textAlignVertical="center"
        {...rest}
      />
      {value.length > 0 ? (
        <Pressable
          onPress={() => onChangeText('')}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
        >
          <Icon name="close" size={17} color={c.textSecondary} />
        </Pressable>
      ) : null}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 13,
    height: 48,
    paddingHorizontal: 12,
    gap: 8,
  },
  input: {
    flex: 1,
    height: '100%',
    fontSize: 15,
    paddingVertical: 0,
    includeFontPadding: false,
  },
});
