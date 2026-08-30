import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { useAppTheme } from '../theme';

interface LogoProps {
  size?: number;
  style?: ViewStyle;
  withCard?: boolean;
}

const Cross: React.FC<{ size: number; color: string }> = ({ size, color }) => {
  const thickness = size * 0.32;
  const radius = thickness * 0.32;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <Rect
        x={(size - thickness) / 2}
        y={0}
        width={thickness}
        height={size}
        rx={radius}
        fill={color}
      />
      <Rect
        x={0}
        y={(size - thickness) / 2}
        width={size}
        height={thickness}
        rx={radius}
        fill={color}
      />
    </Svg>
  );
};

// Flat vector mark (no raster image, no gradient — see project Flat Design system).
export const Logo: React.FC<LogoProps> = ({ size = 88, style, withCard = false }) => {
  const { themeColors: c } = useAppTheme();
  const radius = size * 0.28;

  if (withCard) {
    return (
      <View
        style={[
          styles.card,
          {
            width: size,
            height: size,
            borderRadius: radius,
            backgroundColor: c.surface,
            borderColor: c.border,
          },
          style,
        ]}
      >
        <Cross size={size * 0.5} color={c.primary} />
      </View>
    );
  }

  return (
    <View
      style={[
        styles.badge,
        { width: size, height: size, borderRadius: radius, backgroundColor: c.primary },
        style,
      ]}
    >
      <Cross size={size * 0.5} color={c.textOnPrimary} />
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
  },
});
