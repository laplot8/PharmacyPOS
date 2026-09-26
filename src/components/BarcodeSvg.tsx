import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { useAppTheme } from '../theme';
import { seededRandom } from '../utils/format';

interface BarcodeSvgProps {
  value: string;
  height?: number;
  showValue?: boolean;
}

/** Deterministic EAN-style barcode graphic rendered from the seed value. */
export const BarcodeSvg: React.FC<BarcodeSvgProps> = ({ value, height = 64, showValue = true }) => {
  const { themeColors: c } = useAppTheme();

  const bars: { x: number; w: number }[] = [];
  let x = 0;
  for (let i = 0; i < 44; i += 1) {
    const w = 1 + Math.floor(seededRandom(value, i) * 3);
    if (i % 2 === 0) bars.push({ x, w });
    x += w + 1;
  }
  const totalW = x;
  const barH = showValue ? height - 16 : height;

  return (
    <View style={[styles.wrap, { backgroundColor: c.white }]}>
      <Svg width="100%" height={barH} viewBox={`0 0 ${totalW} ${barH}`} preserveAspectRatio="xMidYMid meet">
        {bars.map((b, i) => (
          <Rect key={i} x={b.x} y={0} width={b.w} height={barH} fill={c.black} />
        ))}
      </Svg>
      {showValue ? (
        <Text style={[styles.value, { color: c.text }]}>{value}</Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  value: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 2,
    marginTop: 4,
  },
});
