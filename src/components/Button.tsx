import React, { useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { useAppTheme } from '../theme';
import { Icon, IconName } from './Icon';

type Variant = 'primary' | 'outline' | 'ghost';

interface ButtonProps {
  title?: string;
  label?: string;
  onPress: () => void;
  variant?: Variant;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: ViewStyle;
  leftIcon?: React.ReactNode;
  icon?: IconName;
  size?: 'small' | 'medium' | 'large';
}

export const Button: React.FC<ButtonProps> = ({
  title,
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  fullWidth = true,
  style,
  leftIcon,
  icon,
}) => {
  const displayTitle = label ?? title ?? '';
  const { themeColors: c } = useAppTheme();
  const isPrimary = variant === 'primary';
  const isOutline = variant === 'outline';
  const scale = useRef(new Animated.Value(1)).current;

  const backgroundColor = isPrimary
    ? disabled
      ? c.primaryLight
      : c.primary
    : 'transparent';
  const borderColor = isOutline ? (disabled ? c.border : c.primary) : 'transparent';
  const textColor = isPrimary
    ? c.textOnPrimary
    : isOutline
      ? disabled
        ? c.textDisabled
        : c.primary
      : disabled
        ? c.textDisabled
        : c.text;

  const animateTo = (toValue: number) => {
    Animated.spring(scale, {
      toValue,
      useNativeDriver: true,
      speed: 40,
      bounciness: 4,
    }).start();
  };

  const dynamicStyle = {
    backgroundColor,
    borderColor,
    borderWidth: isOutline ? 1.5 : 0,
    transform: [{ scale }],
  };

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => animateTo(0.96)}
      onPressOut={() => animateTo(1)}
      disabled={disabled || loading}
      style={fullWidth && styles.full}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
    >
      <Animated.View
        style={[
          styles.base,
          dynamicStyle,
          fullWidth && styles.full,
          style,
        ]}
      >
        <View style={styles.inner}>
          {loading ? (
            <ActivityIndicator color={textColor} />
          ) : (
            <>
              {leftIcon}
              {Boolean(icon) && <Icon name={icon as IconName} size={18} color={textColor} />}
              <Text style={[styles.label, { color: textColor }]}>{displayTitle}</Text>
            </>
          )}
        </View>
      </Animated.View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  base: {
    height: 54,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  full: {
    width: '100%',
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  label: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});
