import React, { useRef, useState } from 'react';
import { StyleSheet, TextInput, TextInputInstance, View } from 'react-native';
import { useAppTheme } from '../theme';

interface OtpInputProps {
  length?: number;
  value: string;
  onChangeText: (code: string) => void;
  error?: boolean;
  editable?: boolean;
}

/** Segmented OTP input. Each box is a flex child of the row (`flex: 1`,
 * `minWidth: 0`) so the row can never overflow its parent — on any screen.
 * The TextInput sits inside a sized wrapper; Android EditText min-width
 * cannot push the layout wider than the wrapper. */
export const OtpInput: React.FC<OtpInputProps> = ({
  length = 6,
  value,
  onChangeText,
  error = false,
  editable = true,
}) => {
  const { themeColors: c } = useAppTheme();
  const refs = useRef<Array<TextInputInstance | null>>(new Array(length).fill(null));
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);

  const digits = Array.from({ length }, (_, i) => value[i] ?? '');

  const setDigitAt = (index: number, digit: string) => {
    const chars = digits.slice();
    chars[index] = digit;
    onChangeText(chars.join('').replace(/\s+$/, ''));
  };

  const handleChangeText = (raw: string, index: number) => {
    const digit = raw.replace(/[^0-9]/g, '').slice(-1);
    setDigitAt(index, digit);
    if (digit && index < length - 1) {
      refs.current[index + 1]?.focus();
    }
  };

  const handleBackspace = (index: number) => {
    if (digits[index]) {
      setDigitAt(index, '');
      return;
    }
    if (index > 0) {
      refs.current[index - 1]?.focus();
      setDigitAt(index - 1, '');
    }
  };

  return (
    <View style={styles.row}>
      {digits.map((digit, i) => {
        const active = focusedIndex === i;
        const borderColor = error ? c.error : active ? c.primary : c.border;
        return (
          <View
            key={i}
            style={[
              styles.boxWrap,
              { borderColor, backgroundColor: c.surface },
            ]}
          >
            <TextInput
              ref={(instance) => {
                refs.current[i] = instance;
              }}
              value={digit}
              onChangeText={(t) => handleChangeText(t, i)}
              onKeyPress={({ nativeEvent }) => {
                if (nativeEvent.key === 'Backspace') handleBackspace(i);
              }}
              onFocus={() => setFocusedIndex(i)}
              onBlur={() => setFocusedIndex((f) => (f === i ? null : f))}
              keyboardType="number-pad"
              maxLength={1}
              editable={editable}
              style={[styles.box, { color: c.text }]}
              textAlign="center"
              textAlignVertical="center"
            />
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    width: '100%',
    gap: 8,
    overflow: 'hidden',
  },
  boxWrap: {
    flex: 1,
    minWidth: 0,
    aspectRatio: 0.87,
    maxHeight: 60,
    borderRadius: 12,
    borderWidth: 1.5,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  box: {
    width: '100%',
    height: '100%',
    fontSize: 20,
    fontWeight: '700',
    paddingVertical: 0,
    paddingHorizontal: 0,
    includeFontPadding: false,
  },
});
