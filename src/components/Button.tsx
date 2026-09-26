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
  size = 'large',
}) => {
  const displayTitle = label ?? title ?? '';
  const { themeColors: c } = useAppTheme();
  const isPrimary = variant === 'primary';
  const isOutline = variant === 'outline';
  const scale = useRef(new Animated.Value(1)).current;
  const sizeStyle = size === 'small' ? styles.small : size === 'medium' ? styles.medium : styles.large;
  const labelStyle = size === 'small' ? styles.labelSmall : size === 'medium' ? styles.labelMedium : styles.labelLarge;
  const iconSize = size === 'small' ? 16 : size === 'medium' ? 17 : 18;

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
      accessibilityLabel={displayTitle}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
    >
      <Animated.View
        style={[
          styles.base,
          sizeStyle,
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
              {Boolean(icon) && <Icon name={icon as IconName} size={iconSize} color={textColor} />}
              <Text style={[styles.label, labelStyle, { color: textColor }]}>{displayTitle}</Text>
            </>
          )}
        </View>
      </Animated.View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  base: {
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
  small: { height: 44, borderRadius: 12, paddingHorizontal: 14 },
  medium: { height: 50, borderRadius: 13, paddingHorizontal: 16 },
  large: { height: 54, borderRadius: 14, paddingHorizontal: 18 },
  label: {
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  labelSmall: { fontSize: 14 },
  labelMedium: { fontSize: 15 },
  labelLarge: { fontSize: 16 },
});
