import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Icon, IconName } from '../../components/Icon';
import { MainStackParamList } from '../../navigation/types';
import { allReports } from '../../data/reports';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const ReportsScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const reports = useMemo(() => allReports(), []);

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader
        title="Reports & Analytics"
        subtitle={`${reports.length} reports · exportable`}
        onBack={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View>
          {chunk(reports, 2).map((row, ri) => (
            <View key={ri} style={styles.gridRow}>
              {row.map((r) => (
                <Pressable
                  key={r.id}
                  style={styles.flex1}
                  onPress={() => navigation.navigate('ReportDetail', { reportId: r.id })}
                  accessibilityRole="button"
                >
                  <Card style={styles.card}>
                    <View style={[styles.iconWrap, { backgroundColor: c.primaryLight }]}>
                      <Icon name={r.icon as IconName} size={20} color={c.primary} />
                    </View>
                    <Text style={[styles.title, { color: c.text }]} numberOfLines={1}>{r.title}</Text>
                    <Text style={[styles.desc, { color: c.textSecondary }]} numberOfLines={2}>
                      {r.description}
                    </Text>
                  </Card>
                </Pressable>
              ))}
            </View>
          ))}
        </View>

        <View style={[styles.exportNote, { backgroundColor: c.infoLight }]}>
          <Icon name="download" size={16} color={c.info} />
          <Text style={[styles.exportText, { color: c.info }]}>
            Every report supports CSV and PDF export. Signed PDFs with the pharmacy letterhead ship with Week 3.
          </Text>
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
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  flex1: {
    flex: 1,
  },
  card: {
    padding: 14,
    minHeight: 118,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  title: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  desc: {
    fontSize: 11.5,
    marginTop: 3,
    lineHeight: 15,
  },
  exportNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 12,
    padding: 12,
    marginTop: 8,
  },
  exportText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '500',
  },
});
