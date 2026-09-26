import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { useAppTheme } from '../../theme';

interface LineChartProps {
  data: number[];
  labels?: string[];
  height?: number;
}

/** Flat line chart with a soft area fill — used on dashboards and reports. */
export const LineChart: React.FC<LineChartProps> = ({ data, labels, height = 170 }) => {
  const { themeColors: c } = useAppTheme();
  const [width, setWidth] = useState(0);
  const pad = 10;
  const padBottom = labels?.length ? 22 : 8;

  if (data.length === 0 || width === 0) {
    return (
      <View
        style={[styles.container, { height }]}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      />
    );
  }

  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const range = max - min || 1;
  const innerW = width - pad * 2;
  const innerH = height - padBottom - pad;

  const points = data.map((v, i) => {
    const x = data.length === 1 ? pad + innerW / 2 : pad + (innerW * i) / (data.length - 1);
    const y = pad + innerH - ((v - min) / range) * innerH;
    return { x, y, v };
  });

  const lineD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaD = `${lineD} L ${points[points.length - 1].x.toFixed(1)} ${(pad + innerH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(pad + innerH).toFixed(1)} Z`;

  return (
    <View
      style={[styles.container, { height }]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      <Svg width={width} height={height}>
        {[0.25, 0.5, 0.75].map((t) => (
          <Line
            key={t}
            x1={pad}
            x2={width - pad}
            y1={pad + innerH * t}
            y2={pad + innerH * t}
            stroke={c.divider}
            strokeWidth={1}
            strokeDasharray="4 4"
          />
        ))}
        <Path d={areaD} fill={c.primaryLight} opacity={0.7} />
        <Path d={lineD} stroke={c.primary} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        {points.map((p, i) => (
          <Circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={i === points.length - 1 ? 4.5 : 3}
            fill={c.surface}
            stroke={c.primary}
            strokeWidth={2}
          />
        ))}
      </Svg>
      {labels?.length ? (
        <View style={styles.labels}>
          {labels.map((l) => (
            <Text key={l} style={[styles.label, { color: c.textDisabled }]} numberOfLines={1}>{l}</Text>
          ))}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    overflow: 'hidden',
  },
  labels: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 10,
    fontWeight: '600',
  },
});
