import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useAppTheme } from '../theme';

interface CheckboxProps {
  checked: boolean;
  onPress: () => void;
  label?: string;
}

export const Checkbox: React.FC<CheckboxProps> = ({ checked, onPress, label }) => {
  const { themeColors: c } = useAppTheme();
  const scale = useRef(new Animated.Value(checked ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(scale, {
      toValue: checked ? 1 : 0,
      useNativeDriver: true,
      speed: 30,
      bounciness: 10,
    }).start();
  }, [checked, scale]);

  const boxBorderColor = checked ? c.primary : c.border;
  const boxBackgroundColor = checked ? c.primary : 'transparent';
  return (
    <Pressable
      style={styles.row}
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
    >
      <View
        style={[
          styles.box,
          { borderColor: boxBorderColor, backgroundColor: boxBackgroundColor },
        ]}
      >
        <Animated.View style={{ transform: [{ scale }] }}>
          <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
            <Path
              d="M5 13l4 4L19 7"
              stroke={c.textOnPrimary}
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </Animated.View>
      </View>
      {label ? <Text style={[styles.label, { color: c.text }]}>{label}</Text> : null}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  box: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    marginLeft: 10,
    fontSize: 14,
    flexShrink: 1,
  },
});
