import React, { useRef } from 'react';
import { Animated, Pressable, StyleSheet } from 'react-native';
import { useAppTheme } from '../theme';
import { Icon, IconName } from './Icon';

interface FABProps {
  onPress: () => void;
  icon?: IconName;
  label?: string;
  bottom?: number;
}

export const FAB: React.FC<FABProps> = ({ onPress, icon = 'plus', label, bottom = 24 }) => {
  const { themeColors: c } = useAppTheme();
  const scale = useRef(new Animated.Value(1)).current;

  const animateTo = (to: number) => {
    Animated.spring(scale, { toValue: to, useNativeDriver: true, speed: 40, bounciness: 4 }).start();
  };

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => animateTo(0.92)}
      onPressOut={() => animateTo(1)}
      style={[styles.wrap, { bottom }]}
      accessibilityRole="button"
      accessibilityLabel={label ?? 'Add'}
    >
      <Animated.View
        style={[
          styles.fab,
          { backgroundColor: c.primary, transform: [{ scale }] },
          !!label && styles.extended,
        ]}
      >
        <Icon name={icon} size={22} color={c.textOnPrimary} />
        {label ? <Animated.Text style={[styles.label, { color: c.textOnPrimary }]}>{label}</Animated.Text> : null}
      </Animated.View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    right: 20,
  },
  fab: {
    flexDirection: 'row',
    gap: 8,
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 8,
  },
  extended: {
    alignSelf: 'flex-end',
    paddingHorizontal: 18,
    height: 52,
    width: undefined,
  },
  label: {
    fontSize: 14.5,
    fontWeight: '700',
  },
});
