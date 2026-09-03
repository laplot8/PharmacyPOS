import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, Alert, FlatList } from 'react-native';
import { colors, spacing, typography } from '../../theme';
import { Icon, Button, SectionHeader, StatusPill, Card, Input } from '../../components';
import { getPlatformStats, listAllOrganizations, suspendOrganization, PlatformStatsInfo } from '../../api/superAdmin.api';
import { formatMoney } from '../../utils/format';

export const SuperAdminDashboardScreen: React.FC = () => {
  const [stats, setStats] = useState<PlatformStatsInfo | null>(null);
  const [orgs, setOrgs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [statsData, orgsData] = await Promise.all([getPlatformStats(), listAllOrganizations({ limit: 50 })]);
      setStats(statsData);
      setOrgs(orgsData);
    } catch (err: any) {
      Alert.alert('Super Admin Error', err.message || 'Failed to load platform data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleToggleSuspend = async (orgId: string, name: string, isSuspended: boolean) => {
    const actionStr = isSuspended ? 'unsuspend' : 'suspend';
    Alert.alert(`${actionStr.toUpperCase()} Organization`, `Are you sure you want to ${actionStr} ${name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: actionStr.toUpperCase(),
        style: isSuspended ? 'default' : 'destructive',
        onPress: async () => {
          try {
            setActionLoading(true);
            await suspendOrganization(orgId, !isSuspended, isSuspended ? '' : 'Suspended by Super Admin');
            Alert.alert('Success', `Organization ${name} ${actionStr}ed.`);
            await loadData();
          } catch (err: any) {
            Alert.alert('Error', err.message || `Failed to ${actionStr} organization`);
          } finally {
            setActionLoading(false);
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <SectionHeader title="SaaS Operations Dashboard" subtitle="Global platform monitoring, tenant management & MRR analytics" />

      {stats && (
        <View style={styles.statsGrid}>
          <Card style={styles.statCard}>
            <Text style={styles.statLabel}>Estimated MRR</Text>
            <Text style={styles.statVal}>{formatMoney(stats.estimatedMrr)}</Text>
          </Card>
          <Card style={styles.statCard}>
            <Text style={styles.statLabel}>Total Organizations</Text>
            <Text style={styles.statVal}>{stats.totalOrganizations}</Text>
            <Text style={styles.statSub}>{stats.activeOrganizations} active / {stats.suspendedOrganizations} suspended</Text>
          </Card>
          <Card style={styles.statCard}>
            <Text style={styles.statLabel}>Total Registered Users</Text>
            <Text style={styles.statVal}>{stats.totalUsers}</Text>
          </Card>
          <Card style={styles.statCard}>
            <Text style={styles.statLabel}>Total Sales Transactions</Text>
            <Text style={styles.statVal}>{stats.totalSalesTransactions}</Text>
          </Card>
        </View>
      )}

      {/* Plan Breakdown */}
      {stats?.planBreakdown && (
        <Card style={styles.breakdownCard}>
          <Text style={styles.cardTitle}>Subscription Plan Breakdown</Text>
          <View style={styles.breakdownRow}>
            {Object.entries(stats.planBreakdown).map(([planKey, count]) => (
              <View key={planKey} style={styles.breakdownItem}>
                <Text style={styles.planKey}>{planKey.toUpperCase()}</Text>
                <Text style={styles.planCount}>{count}</Text>
              </View>
            ))}
          </View>
        </Card>
      )}

      {/* Tenant Organizations List */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Tenant Organizations ({orgs.length})</Text>
        {orgs.map((org) => (
          <Card key={org._id} style={styles.orgCard}>
            <View style={styles.orgHeader}>
              <View>
                <Text style={styles.orgName}>{org.name}</Text>
                <Text style={styles.orgMeta}>Owner: {org.ownerId?.name || 'N/A'} ({org.ownerId?.email || 'N/A'})</Text>
                <Text style={styles.orgMeta}>Plan: {org.plan?.toUpperCase()} • Slug: {org.slug}</Text>
              </View>
              <StatusPill status={org.isSuspended ? 'error' : 'active'} label={org.isSuspended ? 'SUSPENDED' : 'ACTIVE'} />
            </View>

            <View style={styles.orgActions}>
              <Button
                label={org.isSuspended ? 'Unsuspend' : 'Suspend Tenant'}
                variant={org.isSuspended ? 'primary' : 'outline'}
                size="small"
                loading={actionLoading}
                onPress={() => handleToggleSuspend(org._id, org.name, org.isSuspended)}
              />
            </View>
          </Card>
        ))}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginBottom: spacing.lg },
  statCard: { flex: 1, minWidth: '45%', padding: spacing.md },
  statLabel: { ...typography.caption, color: colors.textMuted },
  statVal: { ...typography.h2, color: colors.primary, marginVertical: spacing.xs },
  statSub: { ...typography.caption, color: colors.textSecondary },
  breakdownCard: { padding: spacing.md, marginBottom: spacing.lg },
  cardTitle: { ...typography.h3, color: colors.text, marginBottom: spacing.sm },
  breakdownRow: { flexDirection: 'row', justifyContent: 'space-around' },
  breakdownItem: { alignItems: 'center' },
  planKey: { ...typography.caption, color: colors.textMuted },
  planCount: { ...typography.h3, color: colors.text, marginTop: spacing.xxs },
  section: { marginBottom: spacing.lg },
  sectionTitle: { ...typography.h3, color: colors.text, marginBottom: spacing.md },
  orgCard: { padding: spacing.md, marginBottom: spacing.sm },
  orgHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  orgName: { ...typography.subtitle1, color: colors.text, fontWeight: '700' },
  orgMeta: { ...typography.caption, color: colors.textMuted, marginTop: spacing.xxs },
  orgActions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: spacing.sm, paddingTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.borderLight },
});
