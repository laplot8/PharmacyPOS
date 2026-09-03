import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, Alert, TouchableOpacity } from 'react-native';
import { colors, spacing, typography } from '../../theme';
import { Icon, Button, SectionHeader, StatusPill, Card, ProgressBar } from '../../components';
import { getSubscription, listPlans, changePlan, cancelSubscription, reactivateSubscription, SubscriptionInfo, PlanDefinition, SaaSPlan } from '../../api/billing.api';

export const BillingSubscriptionScreen: React.FC = () => {
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(null);
  const [plans, setPlans] = useState<PlanDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadBillingData = async () => {
    try {
      setLoading(true);
      const [subData, plansData] = await Promise.all([getSubscription(), listPlans()]);
      setSubscription(subData);
      setPlans(plansData);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to load billing information');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBillingData();
  }, []);

  const handleSelectPlan = async (planKey: SaaSPlan) => {
    try {
      setSubmitting(true);
      await changePlan(planKey, 'monthly');
      Alert.alert('Plan Updated', `Successfully subscribed to ${planKey.toUpperCase()} plan.`);
      await loadBillingData();
    } catch (err: any) {
      Alert.alert('Subscription Error', err.message || 'Failed to change subscription plan');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleCancel = async () => {
    if (!subscription) return;
    try {
      setSubmitting(true);
      if (subscription.cancelAtPeriodEnd) {
        await reactivateSubscription();
        Alert.alert('Reactivated', 'Your subscription has been reactivated.');
      } else {
        await cancelSubscription();
        Alert.alert('Cancelled', 'Your subscription will cancel at the end of the current billing cycle.');
      }
      await loadBillingData();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Action failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const usage = subscription?.entitlements.usage;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <SectionHeader title="Billing & Subscription" subtitle="Manage your SaaS subscription, limits, and usage entitlements" />

      {subscription && (
        <Card style={styles.subCard}>
          <View style={styles.subHeader}>
            <View>
              <Text style={styles.planTitle}>{subscription.entitlements.planName}</Text>
              <Text style={styles.cycleText}>
                Billing Cycle: {subscription.billingCycle.toUpperCase()} ({subscription.subscriptionStatus.toUpperCase()})
              </Text>
            </View>
            <StatusPill
              status={subscription.subscriptionStatus === 'active' ? 'active' : 'warning'}
              label={subscription.subscriptionStatus.toUpperCase()}
            />
          </View>

          {subscription.currentPeriodEnd && (
            <Text style={styles.periodText}>
              Current Period Ends: {new Date(subscription.currentPeriodEnd).toLocaleDateString()}
            </Text>
          )}

          {subscription.plan !== 'free' && (
            <View style={styles.subActions}>
              <Button
                label={subscription.cancelAtPeriodEnd ? 'Reactivate Subscription' : 'Cancel at Period End'}
                variant={subscription.cancelAtPeriodEnd ? 'primary' : 'outline'}
                loading={submitting}
                onPress={handleToggleCancel}
              />
            </View>
          )}
        </Card>
      )}

      {/* Usage Entitlements Metering */}
      {usage && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Usage & Entitlement Metering</Text>
          
          <Card style={styles.meterCard}>
            <View style={styles.meterHeader}>
              <Text style={styles.meterLabel}>Team Users</Text>
              <Text style={styles.meterVal}>{usage.users.current} / {usage.users.limit === -1 ? 'Unlimited' : usage.users.limit}</Text>
            </View>
            <ProgressBar progress={usage.users.percentage / 100} color={usage.users.percentage > 85 ? colors.error : colors.primary} />
          </Card>

          <Card style={styles.meterCard}>
            <View style={styles.meterHeader}>
              <Text style={styles.meterLabel}>Medicine Items (SKUs)</Text>
              <Text style={styles.meterVal}>{usage.medicines.current} / {usage.medicines.limit === -1 ? 'Unlimited' : usage.medicines.limit}</Text>
            </View>
            <ProgressBar progress={usage.medicines.percentage / 100} color={usage.medicines.percentage > 85 ? colors.error : colors.primary} />
          </Card>

          <Card style={styles.meterCard}>
            <View style={styles.meterHeader}>
              <Text style={styles.meterLabel}>Monthly Sales Transactions</Text>
              <Text style={styles.meterVal}>{usage.salesMonthly.current} / {usage.salesMonthly.limit === -1 ? 'Unlimited' : usage.salesMonthly.limit}</Text>
            </View>
            <ProgressBar progress={usage.salesMonthly.percentage / 100} color={usage.salesMonthly.percentage > 85 ? colors.error : colors.primary} />
          </Card>
        </View>
      )}

      {/* Available Plans */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Available SaaS Plans</Text>
        {plans.map((p) => {
          const isCurrent = subscription?.plan === p.id;
          return (
            <Card key={p.id} style={[styles.planCard, isCurrent && styles.currentPlanCard]}>
              <View style={styles.planCardHeader}>
                <View>
                  <Text style={styles.planName}>{p.name}</Text>
                  <Text style={styles.planPrice}>
                    ${p.monthlyPrice} <Text style={styles.pricePeriod}>/ month</Text>
                  </Text>
                </View>
                {isCurrent ? (
                  <StatusPill status="active" label="CURRENT PLAN" />
                ) : (
                  <Button
                    label="Switch Plan"
                    size="small"
                    variant="outline"
                    loading={submitting}
                    onPress={() => handleSelectPlan(p.id)}
                  />
                )}
              </View>
              <Text style={styles.planDesc}>{p.description}</Text>
              <View style={styles.featureList}>
                <Text style={styles.featureItem}>• Max Users: {p.limits.maxUsers === -1 ? 'Unlimited' : p.limits.maxUsers}</Text>
                <Text style={styles.featureItem}>• Max Medicines: {p.limits.maxMedicines === -1 ? 'Unlimited' : p.limits.maxMedicines}</Text>
                <Text style={styles.featureItem}>• Monthly Transactions: {p.limits.maxSalesMonthly === -1 ? 'Unlimited' : p.limits.maxSalesMonthly}</Text>
                <Text style={styles.featureItem}>• Audit Logs: {p.features.auditLogs ? 'Included' : 'Not Included'}</Text>
                <Text style={styles.featureItem}>• Advanced Reports: {p.features.advancedReports ? 'Included' : 'Not Included'}</Text>
              </View>
            </Card>
          );
        })}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  subCard: { padding: spacing.md, marginBottom: spacing.lg, backgroundColor: colors.surface },
  subHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  planTitle: { ...typography.h3, color: colors.text },
  cycleText: { ...typography.body2, color: colors.textMuted, marginTop: spacing.xs },
  periodText: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.sm },
  subActions: { marginTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.borderLight, paddingTop: spacing.md },
  section: { marginBottom: spacing.lg },
  sectionTitle: { ...typography.h3, color: colors.text, marginBottom: spacing.md },
  meterCard: { marginBottom: spacing.sm, padding: spacing.md },
  meterHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.xs },
  meterLabel: { ...typography.subtitle2, color: colors.text },
  meterVal: { ...typography.caption, color: colors.textSecondary, fontWeight: '600' },
  planCard: { marginBottom: spacing.md, padding: spacing.md },
  currentPlanCard: { borderColor: colors.primary, borderWidth: 2 },
  planCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  planName: { ...typography.h3, color: colors.text },
  planPrice: { ...typography.h2, color: colors.primary, marginTop: spacing.xs },
  pricePeriod: { ...typography.body2, color: colors.textMuted },
  planDesc: { ...typography.body2, color: colors.textSecondary, marginVertical: spacing.sm },
  featureList: { marginTop: spacing.xs },
  featureItem: { ...typography.caption, color: colors.textMuted, lineHeight: 18 },
});
