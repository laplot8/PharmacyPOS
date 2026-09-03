import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Chip } from '../../components/Chip';
import { SectionHeader } from '../../components/SectionHeader';
import { LineChart } from '../../components/charts/LineChart';
import { BarChart } from '../../components/charts/BarChart';
import { DonutChart } from '../../components/charts/DonutChart';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';
import { buildReportDef } from '../../api/reportAdapters';
import { useApi } from '../../api/hooks';
import { EmptyState } from '../../components/EmptyState';

type Nav = NativeStackNavigationProp<MainStackParamList>;

const PERIODS = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This Week' },
  { key: 'month', label: 'This Month' },
  { key: 'year', label: 'This Year' },
];

/** Generic report template: period chips, chart, KPIs and a data table. */
export const ReportDetailScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<MainStackParamList, 'ReportDetail'>>();
  const toast = useToast();
  const [period, setPeriod] = useState('week');
  const { data: report, loading, error, reload } = useApi(() => buildReportDef(route.params.reportId, period), [route.params.reportId, period]);

  if (loading && !report) {
    return (
      <View style={[styles.flex, styles.center, { backgroundColor: c.background }]}>
        <ActivityIndicator color={c.primary} />
      </View>
    );
  }

  if (!report || error) {
    return (
      <View style={[styles.flex, { backgroundColor: c.background }]}>
        <AppHeader title="Report" onBack={() => navigation.goBack()} />
        <EmptyState
          icon="alert-circle"
          title={error ? "Couldn't load report" : 'Report not found'}
          message={error ?? undefined}
          onAction={error ? reload : () => navigation.goBack()}
          actionLabel={error ? 'Retry' : 'Go back'}
        />
      </View>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title={report.title} subtitle={report.description} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.periodRow}>
          {PERIODS.map((p) => (
            <Chip key={p.key} label={p.label} selected={period === p.key} onPress={() => setPeriod(p.key)} />
          ))}
        </View>

        <View>
          {chunk(report.kpis, 2).map((row, ri) => (
            <View key={ri} style={styles.kpiGridRow}>
              {row.map((k) => (
                <Card key={k.label} style={styles.kpiCard}>
                  <Text style={[styles.kpiValue, { color: c.primaryDark }]} numberOfLines={1}>{k.value}</Text>
                  <Text style={[styles.kpiLabel, { color: c.textSecondary }]}>{k.label}</Text>
                  {k.sub ? <Text style={[styles.kpiSub, { color: c.textDisabled }]} numberOfLines={1}>{k.sub}</Text> : null}
                </Card>
              ))}
            </View>
          ))}
        </View>

        {report.chart === 'line' && report.series ? (
          <Card style={styles.card}>
            <SectionHeader title="Trend" />
            <LineChart data={report.series.values} labels={report.series.labels} />
          </Card>
        ) : null}

        {report.chart === 'bar' && report.barData ? (
          <Card style={styles.card}>
            <SectionHeader title="Breakdown" />
            <BarChart
              data={report.barData}
              valueFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v))}
            />
          </Card>
        ) : null}

        {report.chart === 'donut' && report.segments ? (
          <Card style={styles.card}>
            <SectionHeader title="Split" />
            <DonutChart segments={report.segments} />
          </Card>
        ) : null}

        <Card style={styles.card}>
          <SectionHeader title="Details" />
          <View style={styles.tableHeader}>
            {report.table.columns.map((col) => (
              <Text
                key={col}
                style={[
                  styles.th,
                  { color: c.textSecondary },
                  col === report.table.columns[report.table.columns.length - 1] && styles.thRight,
                ]}
              >
                {col}
              </Text>
            ))}
          </View>
          {report.table.rows.map((row, i) => (
            <View key={i} style={styles.tableRow}>
              {row.map((cell, j) => (
                <Text
                  key={j}
                  style={[styles.td, j === 0 ? styles.tdFirst : styles.tdRest, j === row.length - 1 && styles.tdRight]}
                  numberOfLines={1}
                >
                  {cell}
                </Text>
              ))}
            </View>
          ))}
        </Card>

        <View style={styles.exportRow}>
          <Button
            title="Export CSV"
            variant="outline"
            style={styles.exportBtn}
            onPress={() => toast.show('CSV exported (demo)', 'info')}
          />
          <Button
            title="Export PDF"
            variant="outline"
            style={styles.exportBtn}
            onPress={() => toast.show('PDF export is not available in this build', 'info')}
          />
        </View>
      </ScrollView>
    </View>
  );
};

const chunk = <T,>(list: T[], size: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  periodRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  kpiGridRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  kpiCard: {
    flex: 1,
    padding: 14,
  },
  kpiValue: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  kpiLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 3,
  },
  kpiSub: {
    fontSize: 10.5,
    marginTop: 2,
  },
  card: {
    padding: 16,
    marginBottom: 14,
  },
  tableHeader: {
    flexDirection: 'row',
    paddingVertical: 8,
    borderBottomWidth: 1.5,
    borderBottomColor: 'rgba(226, 232, 240, 0.9)',
  },
  th: {
    flex: 1,
    fontSize: 10.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  thRight: {
    textAlign: 'right',
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(226, 232, 240, 0.6)',
  },
  td: {
    flex: 1,
    fontSize: 12.5,
  },
  tdFirst: {
    fontWeight: '700',
  },
  tdRest: {
    fontWeight: '500',
  },
  tdRight: {
    textAlign: 'right',
  },
  exportRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
  },
  exportBtn: {
    flex: 1,
    height: 48,
  },
});
