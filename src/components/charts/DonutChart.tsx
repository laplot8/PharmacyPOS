import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useAppTheme } from '../../theme';
import { formatNumber } from '../../utils/format';
import { ReportSegment } from '../../types';

interface DonutChartProps {
  segments: ReportSegment[];
  size?: number;
  thickness?: number;
  centerLabel?: string;
}

/** Flat donut chart with a legend below. */
export const DonutChart: React.FC<DonutChartProps> = ({
  segments, size = 150, thickness = 20, centerLabel,
}) => {
  const { themeColors: c } = useAppTheme();
  const total = segments.reduce((s, seg) => s + seg.value, 0) || 1;
  const r = (size - thickness) / 2;
  const cx = size / 2;
  const circumference = 2 * Math.PI * r;

  let offset = 0;
  const arcs = segments.map((seg) => {
    const fraction = seg.value / total;
    const dash = fraction * circumference;
    const arc = { ...seg, dash, gap: circumference - dash, rotation: (offset / circumference) * 360 - 90 };
    offset += dash;
    return arc;
  });

  return (
    <View style={styles.container}>
      <View style={{ width: size, height: size }}>
        <Svg width={size} height={size}>
          <Circle cx={cx} cy={cx} r={r} stroke={c.divider} strokeWidth={thickness} fill="none" />
          {arcs.map((arc) => (
            <Circle
              key={arc.label}
              cx={cx}
              cy={cx}
              r={r}
              stroke={arc.color}
              strokeWidth={thickness}
              fill="none"
              strokeDasharray={`${arc.dash} ${arc.gap}`}
              strokeDashoffset={0}
              transform={`rotate(${arc.rotation} ${cx} ${cx})`}
              strokeLinecap="butt"
            />
          ))}
        </Svg>
        <View style={styles.center}>
          <Text style={[styles.centerValue, { color: c.text }]} numberOfLines={1}>
            {centerLabel ?? formatNumber(total)}
          </Text>
        </View>
      </View>
      <View style={styles.legend}>
        {segments.map((seg) => (
          <View key={seg.label} style={styles.legendRow}>
            <View style={[styles.dot, { backgroundColor: seg.color }]} />
            <Text style={[styles.legendLabel, { color: c.textSecondary }]} numberOfLines={1}>
              {seg.label}
            </Text>
            <Text style={[styles.legendValue, { color: c.text }]}>{formatNumber(seg.value)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    width: '100%',
  },
  center: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    pointerEvents: 'none',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  centerValue: {
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  legend: {
    flex: 1,
    gap: 9,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendLabel: {
    fontSize: 12.5,
    flex: 1,
  },
  legendValue: {
    fontSize: 12.5,
    fontWeight: '700',
  },
});
