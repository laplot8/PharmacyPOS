import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { useAppTheme } from '../../theme';

interface BarChartProps {
  data: { label: string; value: number }[];
  height?: number;
  color?: string;
  valueFormatter?: (value: number) => string;
}

/** Flat bar chart: rounded bars, value on top, label below. */
export const BarChart: React.FC<BarChartProps> = ({
  data, height = 180, color, valueFormatter,
}) => {
  const { themeColors: c } = useAppTheme();
  const [width, setWidth] = useState(0);
  const topPad = 20;
  const bottomPad = 24;
  const fill = color ?? c.primary;

  if (data.length === 0 || width === 0) {
    return (
      <View
        style={[styles.container, { height }]}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      />
    );
  }

  const max = Math.max(...data.map((d) => d.value), 1);
  const gap = 10;
  const barW = Math.max(8, (width - gap * (data.length + 1)) / data.length);
  const innerH = height - topPad - bottomPad;

  return (
    <View
      style={[styles.container, { height }]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      <Svg width={width} height={height}>
        {data.map((d, i) => {
          const h = Math.max(3, (d.value / max) * innerH);
          const x = gap + i * (barW + gap);
          const y = topPad + innerH - h;
          return (
            <React.Fragment key={`${d.label}-${i}`}>
              <Rect x={x} y={y} width={barW} height={h} rx={5} fill={fill} />
            </React.Fragment>
          );
        })}
      </Svg>
      {data.map((d, i) => {
        const x = gap + i * (barW + gap);
        return (
          <React.Fragment key={`ov-${d.label}-${i}`}>
            <Text
              style={[
                styles.value,
                styles.overlay,
                { left: x, width: barW, color: c.textSecondary },
              ]}
              numberOfLines={1}
            >
              {valueFormatter ? valueFormatter(d.value) : d.value}
            </Text>
            <Text
              style={[styles.label, styles.overlay, { left: x, width: barW, color: c.textDisabled }]}
              numberOfLines={1}
            >
              {d.label}
            </Text>
          </React.Fragment>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    overflow: 'hidden',
  },
  overlay: {
    position: 'absolute',
    textAlign: 'center',
  },
  value: {
    fontSize: 10,
    fontWeight: '700',
  },
  label: {
    fontSize: 10,
    fontWeight: '600',
    bottom: 0,
  },
});
