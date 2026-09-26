import React, { useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Icon, IconName } from '../../components/Icon';
import { SectionHeader } from '../../components/SectionHeader';
import { Button } from '../../components/Button';
import { OtpInput } from '../../components/OtpInput';
import { AppModal } from '../../components/AppModal';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';
import { useAuth } from '../../auth/AuthContext';
import { useApi } from '../../api/hooks';
import * as authApi from '../../api/auth.api';
import { timeAgo } from '../../utils/format';

type Nav = NativeStackNavigationProp<MainStackParamList>;

async function loadSecurityData() {
  const sessions = await authApi.listMySessions();
  return { sessions };
}

/**
 * Real security controls (Week 4 hardening pass) — replaces the earlier "current policy" read-only
 * summary now that the backend actually has TOTP 2FA and session management behind it (see
 * backend/README.md "Security"). Still shows the fixed policy facts (bcrypt, token lifetimes, rate
 * limiting) since those aren't user-configurable — only 2FA and sessions are.
 */
export const SecurityScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const { user } = useAuth();
  const toast = useToast();

  const { data, loading, error, reload } = useApi(loadSecurityData);

  const [setupOpen, setSetupOpen] = useState(false);
  const [setupStep, setSetupStep] = useState<'qr' | 'confirm'>('qr');
  const [qrData, setQrData] = useState<{ secret: string; qrCodeDataUrl: string } | null>(null);
  const [confirmCode, setConfirmCode] = useState('');
  const [disableOpen, setDisableOpen] = useState(false);
  const [disableCode, setDisableCode] = useState('');
  const [busy, setBusy] = useState(false);

  const facts: { icon: IconName; title: string; desc: string }[] = [
    { icon: 'lock', title: 'Password hashing', desc: 'bcrypt, salted, never stored or logged in plain text.' },
    { icon: 'clock', title: 'Session length', desc: 'Access tokens expire after 15 minutes; refresh tokens rotate on every use.' },
    { icon: 'shield', title: 'Account lockout', desc: 'Too many failed logins temporarily locks the account.' },
    { icon: 'history', title: 'Audit trail', desc: 'Admin and inventory actions are logged — see Audit Log.' },
  ];

  const startSetup = async () => {
    setBusy(true);
    try {
      const res = await authApi.beginTwoFactorSetup();
      setQrData(res);
      setSetupStep('qr');
      setConfirmCode('');
      setSetupOpen(true);
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Could not start setup', 'error');
    } finally {
      setBusy(false);
    }
  };

  const confirmSetup = async () => {
    if (confirmCode.length < 6) return;
    setBusy(true);
    try {
      await authApi.confirmTwoFactorSetup(confirmCode);
      toast.show('Two-factor authentication enabled');
      setSetupOpen(false);
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Invalid code', 'error');
    } finally {
      setBusy(false);
    }
  };

  const submitDisable = async () => {
    if (disableCode.length < 6) return;
    setBusy(true);
    try {
      await authApi.disableTwoFactor(disableCode);
      toast.show('Two-factor authentication disabled');
      setDisableOpen(false);
      setDisableCode('');
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Invalid code', 'error');
    } finally {
      setBusy(false);
    }
  };

  const revokeOthers = async () => {
    setBusy(true);
    try {
      await authApi.revokeAllOtherSessions();
      toast.show('Other sessions signed out');
      reload();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Could not revoke sessions', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title="Security" subtitle="Applies to your account" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Card style={styles.card}>
          <SectionHeader title="Two-Factor Authentication" />
          <View style={styles.twoFactorRow}>
            <View style={[styles.rowIcon, { backgroundColor: user?.twoFactorEnabled ? c.successLight : c.surfaceAlt }]}>
              <Icon name="shield" size={18} color={user?.twoFactorEnabled ? c.success : c.textSecondary} />
            </View>
            <View style={styles.rowTexts}>
              <Text style={[styles.rowTitle, { color: c.text }]}>
                {user?.twoFactorEnabled ? 'Enabled' : 'Not enabled'}
              </Text>
              <Text style={[styles.rowDesc, { color: c.textSecondary }]}>
                Adds a 6-digit authenticator app code to every sign-in.
              </Text>
            </View>
          </View>
          {user?.twoFactorEnabled ? (
            <Button title="Disable Two-Factor" variant="outline" onPress={() => setDisableOpen(true)} />
          ) : (
            <Button title="Enable Two-Factor" onPress={startSetup} loading={busy} />
          )}
        </Card>

        <Card style={styles.card}>
          <SectionHeader title="Active Sessions" />
          {loading && !data ? (
            <ActivityIndicator color={c.primary} style={styles.loader} />
          ) : error && !data ? (
            <View style={styles.sessionError}>
              <Text style={[styles.rowDesc, { color: c.error }]}>{error}</Text>
              <Button title="Retry" variant="ghost" onPress={reload} />
            </View>
          ) : (
            <>
              {(data?.sessions ?? []).map((s) => (
                <View key={s._id} style={styles.row}>
                  <View style={[styles.rowIcon, { backgroundColor: c.surfaceAlt }]}>
                    <Icon name="phone" size={16} color={c.textSecondary} />
                  </View>
                  <View style={styles.rowTexts}>
                    <Text style={[styles.rowTitle, { color: c.text }]} numberOfLines={1}>
                      {s.userAgent ?? 'Unknown device'}
                    </Text>
                    <Text style={[styles.rowDesc, { color: c.textSecondary }]}>
                      {s.ip ?? 'Unknown IP'} · active {timeAgo(s.createdAt)}
                    </Text>
                  </View>
                </View>
              ))}
              {(data?.sessions.length ?? 0) > 1 ? (
                <Button title="Sign Out Other Sessions" variant="ghost" onPress={revokeOthers} loading={busy} />
              ) : null}
            </>
          )}
        </Card>

        <Card style={styles.card}>
          <SectionHeader title="Current Policy" />
          {facts.map((f) => (
            <View key={f.title} style={styles.row}>
              <View style={[styles.rowIcon, { backgroundColor: c.surfaceAlt }]}>
                <Icon name={f.icon} size={17} color={c.textSecondary} />
              </View>
              <View style={styles.rowTexts}>
                <Text style={[styles.rowTitle, { color: c.text }]}>{f.title}</Text>
                <Text style={[styles.rowDesc, { color: c.textSecondary }]}>{f.desc}</Text>
              </View>
            </View>
          ))}
        </Card>
      </ScrollView>

      <AppModal visible={setupOpen} onClose={() => setSetupOpen(false)}>
        {setupStep === 'qr' && qrData ? (
          <View>
            <Text style={[styles.modalTitle, { color: c.text }]}>Scan This QR Code</Text>
            <Text style={[styles.modalSub, { color: c.textSecondary }]}>
              Use Google Authenticator, Microsoft Authenticator or Authy to scan the code below.
            </Text>
            <View style={styles.qrWrap}>
              <Image source={{ uri: qrData.qrCodeDataUrl }} style={styles.qrImage} resizeMode="contain" />
            </View>
            <Text style={[styles.secretText, { color: c.textSecondary }]} selectable>
              Or enter manually: {qrData.secret}
            </Text>
            <View style={styles.modalActions}>
              <Button title="I've Added It — Continue" onPress={() => setSetupStep('confirm')} />
              <Button title="Cancel" variant="ghost" onPress={() => setSetupOpen(false)} />
            </View>
          </View>
        ) : (
          <View>
            <Text style={[styles.modalTitle, { color: c.text }]}>Enter The Code</Text>
            <Text style={[styles.modalSub, { color: c.textSecondary }]}>
              Enter the 6-digit code your authenticator app is showing now.
            </Text>
            <OtpInput length={6} value={confirmCode} onChangeText={setConfirmCode} editable={!busy} />
            <View style={styles.modalActions}>
              <Button title="Confirm & Enable" onPress={confirmSetup} loading={busy} disabled={confirmCode.length < 6} />
              <Button title="Back" variant="ghost" onPress={() => setSetupStep('qr')} disabled={busy} />
            </View>
          </View>
        )}
      </AppModal>

      <AppModal visible={disableOpen} onClose={() => setDisableOpen(false)}>
        <Text style={[styles.modalTitle, { color: c.text }]}>Disable Two-Factor</Text>
        <Text style={[styles.modalSub, { color: c.textSecondary }]}>
          Enter your current authenticator code to confirm.
        </Text>
        <OtpInput length={6} value={disableCode} onChangeText={setDisableCode} editable={!busy} />
        <View style={styles.modalActions}>
          <Button title="Disable" onPress={submitDisable} loading={busy} disabled={disableCode.length < 6} />
          <Button title="Cancel" variant="ghost" onPress={() => setDisableOpen(false)} disabled={busy} />
        </View>
      </AppModal>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  sessionError: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  card: {
    padding: 16,
    marginBottom: 14,
  },
  loader: {
    paddingVertical: 12,
  },
  twoFactorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(226, 232, 240, 0.6)',
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTexts: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  rowDesc: {
    fontSize: 12,
    marginTop: 2,
    lineHeight: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  modalSub: {
    fontSize: 12.5,
    marginTop: 4,
    marginBottom: 16,
    lineHeight: 18,
  },
  qrWrap: {
    alignItems: 'center',
    marginBottom: 12,
  },
  qrImage: {
    width: 200,
    height: 200,
  },
  secretText: {
    fontSize: 11.5,
    textAlign: 'center',
    marginBottom: 8,
  },
  modalActions: {
    gap: 8,
    marginTop: 16,
  },
});
