import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, Alert, Modal } from 'react-native';
import { colors, spacing, typography } from '../../theme';
import { Button, Input, SectionHeader, StatusPill, Card, ConfirmModal } from '../../components';
import { listMembers, inviteMember, listInvitations, revokeInvitation, removeMember, OrganizationMemberInfo, InvitationInfo } from '../../api/organization.api';

export const TeamMembersScreen: React.FC = () => {
  const [members, setMembers] = useState<OrganizationMemberInfo[]>([]);
  const [invitations, setInvitations] = useState<InvitationInfo[]>([]);
  const [loading, setLoading] = useState(true);

  // Invite Modal
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('cashier');
  const [inviting, setInviting] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState<{ id: string; name: string } | null>(null);
  const [removing, setRemoving] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [membersData, invitesData] = await Promise.all([listMembers(), listInvitations()]);
      setMembers(membersData);
      setInvitations(invitesData);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to load team members');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSendInvite = async () => {
    if (!inviteEmail.trim() || !inviteEmail.includes('@')) {
      Alert.alert('Validation Error', 'Please enter a valid email address');
      return;
    }
    try {
      setInviting(true);
      await inviteMember({ email: inviteEmail, role: inviteRole });
      Alert.alert('Success', `Invitation sent to ${inviteEmail}`);
      setShowInviteModal(false);
      setInviteEmail('');
      await loadData();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to send invitation');
    } finally {
      setInviting(false);
    }
  };

  const handleRevokeInvite = async (invitationId: string) => {
    try {
      await revokeInvitation(invitationId);
      Alert.alert('Revoked', 'Invitation revoked.');
      await loadData();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to revoke invitation');
    }
  };

  const handleRemoveMember = (memberId: string, name: string) => {
    setMemberToRemove({ id: memberId, name });
  };

  const confirmRemoveMember = async () => {
    if (!memberToRemove) return;
    try {
      setRemoving(true);
      await removeMember(memberToRemove.id);
      setMemberToRemove(null);
      await loadData();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to remove member');
    } finally {
      setRemoving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <SectionHeader
        title="Team Members & Roles"
        subtitle="Manage access control, member roles, and invitations"
        right={<Button label="Invite Member" icon="plus" size="small" onPress={() => setShowInviteModal(true)} />}
      />

      <FlatList
        data={members}
        keyExtractor={(item) => item._id}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          invitations.length > 0 ? (
            <View style={styles.invitesSection}>
              <Text style={styles.sectionHeaderTitle}>Pending Invitations ({invitations.length})</Text>
              {invitations.map((inv) => (
                <Card key={inv._id} style={styles.inviteCard}>
                  <View style={styles.inviteInfo}>
                    <Text style={styles.inviteEmail}>{inv.email}</Text>
                    <Text style={styles.inviteMeta}>Role: {inv.role.toUpperCase()} • Status: {inv.status}</Text>
                  </View>
                  <Button label="Revoke" size="small" variant="outline" onPress={() => handleRevokeInvite(inv._id)} />
                </Card>
              ))}
              <Text style={styles.sectionHeaderTitle}>Active Members ({members.length})</Text>
            </View>
          ) : (
            <Text style={styles.sectionHeaderTitle}>Active Members ({members.length})</Text>
          )
        }
        renderItem={({ item }) => {
          const user = item.userId;
          if (!user) return null;
          return (
            <Card style={styles.memberCard}>
              <View style={styles.memberHeader}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{user.name ? user.name[0].toUpperCase() : 'U'}</Text>
                </View>
                <View style={styles.memberInfo}>
                  <Text style={styles.memberName}>{user.name}</Text>
                  <Text style={styles.memberEmail}>{user.email}</Text>
                </View>
                <StatusPill status={item.status === 'active' ? 'active' : 'inactive'} label={item.role.toUpperCase()} />
              </View>

              {item.role !== 'owner' && (
                <View style={styles.memberActions}>
                  <Button
                    label="Remove"
                    size="small"
                    variant="outline"
                    onPress={() => handleRemoveMember(item._id, user.name)}
                  />
                </View>
              )}
            </Card>
          );
        }}
      />

      {/* Invite Member Modal */}
      <Modal visible={showInviteModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Invite Team Member</Text>
            <Text style={styles.modalSub}>Send an email invitation to join this organization</Text>

            <Input label="Member Email" placeholder="colleague@pharmacy.com" value={inviteEmail} onChangeText={setInviteEmail} keyboardType="email-address" />

            <View style={styles.roleContainer}>
              <Text style={styles.roleLabel}>Assigned Role</Text>
              <View style={styles.roleWrap}>
                {['admin', 'manager', 'pharmacist', 'cashier'].map((role) => (
                  <Button
                    key={role}
                    title={role.toUpperCase()}
                    variant={inviteRole === role ? 'primary' : 'outline'}
                    onPress={() => setInviteRole(role)}
                    style={styles.roleBtn}
                    fullWidth={false}
                  />
                ))}
              </View>
            </View>

            <View style={styles.modalActions}>
              <Button label="Cancel" variant="outline" onPress={() => setShowInviteModal(false)} style={styles.modalBtn} />
              <Button label="Send Invitation" loading={inviting} onPress={handleSendInvite} style={styles.modalBtn} />
            </View>
          </View>
        </View>
      </Modal>

      <ConfirmModal
        visible={Boolean(memberToRemove)}
        title="Remove Member"
        message={`Are you sure you want to remove ${memberToRemove?.name ?? 'this member'} from this organization?`}
        variant="danger"
        confirmText="Remove"
        cancelText="Cancel"
        loading={removing}
        onCancel={() => setMemberToRemove(null)}
        onConfirm={confirmRemoveMember}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.md },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { paddingTop: spacing.sm },
  sectionHeaderTitle: { ...typography.h3, color: colors.text, marginVertical: spacing.md },
  invitesSection: { marginBottom: spacing.md },
  inviteCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.md, marginBottom: spacing.xs },
  inviteInfo: { flex: 1 },
  inviteEmail: { ...typography.subtitle1, color: colors.text },
  inviteMeta: { ...typography.caption, color: colors.textMuted },

  memberCard: { padding: spacing.md, marginBottom: spacing.sm },
  memberHeader: { flexDirection: 'row', alignItems: 'center' },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center', marginRight: spacing.md },
  avatarText: { ...typography.subtitle1, color: colors.primary, fontWeight: '700' },
  memberInfo: { flex: 1 },
  memberName: { ...typography.subtitle1, color: colors.text, fontWeight: '600' },
  memberEmail: { ...typography.caption, color: colors.textMuted },
  memberActions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: spacing.sm, paddingTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.borderLight },

  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: spacing.lg },
  modalCard: { backgroundColor: colors.surface, borderRadius: 12, padding: spacing.lg },
  modalTitle: { ...typography.h3, color: colors.text },
  modalSub: { ...typography.body2, color: colors.textMuted, marginBottom: spacing.md },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: spacing.lg, gap: spacing.sm },
  modalBtn: { minWidth: 120 },
  roleContainer: { marginBottom: 12 },
  roleLabel: { fontSize: 13, fontWeight: '600', marginBottom: 8, marginLeft: 2 },
  roleWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  roleBtn: { minWidth: 70 },
});
