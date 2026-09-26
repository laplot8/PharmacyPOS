import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { useAppTheme } from '../theme';
import { initials } from '../utils/format';

interface AvatarProps {
  name: string;
  size?: number;
  style?: ViewStyle;
  tone?: 'primary' | 'info' | 'warning';
}

export const Avatar: React.FC<AvatarProps> = ({ name, size = 40, style, tone = 'primary' }) => {
  const { themeColors: c } = useAppTheme();
  const bg = tone === 'info' ? c.infoLight : tone === 'warning' ? c.warningLight : c.primaryLight;
  const fg = tone === 'info' ? c.info : tone === 'warning' ? c.warningText : c.primaryDark;
  return (
    <View
      style={[
        styles.circle,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: bg },
        style,
      ]}
    >
      <Text style={[styles.initials, { color: fg, fontSize: size * 0.38 }]}>{initials(name)}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    fontWeight: '800',
  },
});
