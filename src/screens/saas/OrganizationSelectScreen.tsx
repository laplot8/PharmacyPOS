import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Alert, Modal } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { MainStackParamList } from '../../navigation/types';
import { colors, spacing, typography } from '../../theme';
import { Icon, Button, Input, SectionHeader, StatusPill, Card } from '../../components';
import { getMyOrganizations, switchOrganization, OrganizationInfo } from '../../api/organization.api';
import { createOrganization } from '../../api/onboarding.api';
import { setActiveOrganizationId } from '../../api/client';

export const OrganizationSelectScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList>>();
  const [orgs, setOrgs] = useState<OrganizationInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [switching, setSwitching] = useState<string | null>(null);

  // New Organization Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newOrgName, setNewOrgName] = useState('');
  const [newOrgCurrency, setNewOrgCurrency] = useState('USD');
  const [creating, setCreating] = useState(false);

  const loadOrganizations = async () => {
    try {
      setLoading(true);
      const data = await getMyOrganizations();
      setOrgs(data);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to load organizations');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrganizations();
  }, []);

  const handleSelect = async (org: OrganizationInfo) => {
    try {
      setSwitching(org._id);
      const result = await switchOrganization(org._id);
      setActiveOrganizationId(org._id);
      Alert.alert('Success', `Switched workspace to ${org.name}`);
      navigation.navigate('Dashboard');
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to switch organization');
    } finally {
      setSwitching(null);
    }
  };

  const handleCreate = async () => {
    if (!newOrgName.trim()) {
      Alert.alert('Validation Error', 'Organization name is required');
      return;
    }
    try {
      setCreating(true);
      const res = await createOrganization({ name: newOrgName, currency: newOrgCurrency, plan: 'free' });
      setActiveOrganizationId(res.organization._id);
      setShowCreateModal(false);
      setNewOrgName('');
      Alert.alert('Success', `Created organization ${res.organization.name}`);
      await loadOrganizations();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to create organization');
    } finally {
      setCreating(false);
    }
  };

  return (
    <View style={styles.container}>
      <SectionHeader
        title="Select Workspace"
        subtitle="Choose an organization to manage or create a new pharmacy workspace"
        right={<Button label="New Workspace" icon="plus" size="small" onPress={() => setShowCreateModal(true)} />}
      />

      {loading ? (
        <ActivityIndicator size="large" color={colors.primary} style={styles.loader} />
      ) : orgs.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Icon name="briefcase" size={48} color={colors.textMuted} />
          <Text style={styles.emptyTitle}>No Organizations Found</Text>
          <Text style={styles.emptySubtitle}>You are not a member of any organization yet. Create your first pharmacy workspace to get started.</Text>
          <Button label="Create Organization" icon="plus" onPress={() => setShowCreateModal(true)} style={styles.createBtn} />
        </View>
      ) : (
        <FlatList
          data={orgs}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <Card style={styles.orgCard} onPress={() => handleSelect(item)}>
              <View style={styles.cardHeader}>
                <View style={styles.iconBox}>
                  <Icon name="pharmacy" size={24} color={colors.primary} />
                </View>
                <View style={styles.orgInfo}>
                  <Text style={styles.orgName}>{item.name}</Text>
                  <Text style={styles.orgSlug}>slug: {item.slug}</Text>
                </View>
                {switching === item._id ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <StatusPill status={item.subscriptionStatus === 'active' ? 'active' : 'warning'} label={item.plan.toUpperCase()} />
                )}
              </View>
              <View style={styles.cardFooter}>
                <Text style={styles.roleText}>Role: {item.role.toUpperCase()}</Text>
                <Icon name="chevron-right" size={20} color={colors.textMuted} />
              </View>
            </Card>
          )}
        />
      )}

      {/* Create Organization Modal */}
      <Modal visible={showCreateModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Create Workspace</Text>
            <Text style={styles.modalSub}>Set up a new multi-tenant pharmacy workspace</Text>

            <Input label="Organization Name" placeholder="e.g. HealthCare Pharmacy" value={newOrgName} onChangeText={setNewOrgName} />
            <Input label="Default Currency" placeholder="USD, PKR, EUR..." value={newOrgCurrency} onChangeText={setNewOrgCurrency} />

            <View style={styles.modalActions}>
              <Button label="Cancel" variant="outline" onPress={() => setShowCreateModal(false)} style={styles.modalBtn} />
              <Button label="Create" loading={creating} onPress={handleCreate} style={styles.modalBtn} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.md },
  loader: { marginTop: spacing.xxl },
  emptyContainer: { alignItems: 'center', justifyContent: 'center', padding: spacing.xl, marginTop: spacing.xxl },
  emptyTitle: { ...typography.h3, color: colors.text, marginTop: spacing.md },
  emptySubtitle: { ...typography.body2, color: colors.textMuted, textAlign: 'center', marginTop: spacing.xs, marginBottom: spacing.lg },
  createBtn: { minWidth: 200 },
  listContent: { paddingTop: spacing.md },
  orgCard: { marginBottom: spacing.md, padding: spacing.md },
  cardHeader: { flexDirection: 'row', alignItems: 'center' },
  iconBox: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center', marginRight: spacing.md },
  orgInfo: { flex: 1 },
  orgName: { ...typography.subtitle1, color: colors.text, fontWeight: '600' },
  orgSlug: { ...typography.caption, color: colors.textMuted },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.md, paddingTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.borderLight },
  roleText: { ...typography.caption, color: colors.textSecondary, fontWeight: '500' },

  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: spacing.lg },
  modalCard: { backgroundColor: colors.surface, borderRadius: 12, padding: spacing.lg },
  modalTitle: { ...typography.h3, color: colors.text },
  modalSub: { ...typography.body2, color: colors.textMuted, marginBottom: spacing.md },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: spacing.lg, gap: spacing.sm },
  modalBtn: { minWidth: 100 },
});
