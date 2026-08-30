import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AuthStackParamList } from '../../navigation/AuthNavigator';
import { useAppTheme } from '../../theme';
import { isValidEmail } from '../../utils/validators';
import { useCooldown } from '../../hooks/useCooldown';
import { AuthHeader } from '../../components/AuthHeader';
import { Input } from '../../components/Input';
import { OtpInput } from '../../components/OtpInput';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { KeyboardAwareScreen } from '../../components/KeyboardAwareScreen';
import { AppModal } from '../../components/AppModal';
import { ResetPasswordModal } from '../../components/ResetPasswordModal';
import * as authApi from '../../api/auth.api';
import { ApiError } from '../../api/client';

type Props = NativeStackScreenProps<AuthStackParamList, 'ForgotPassword'>;

const OTP_LENGTH = 6;
const RESEND_COOLDOWN_SECONDS = 30;

type Step = 'email' | 'otp';

export const ForgotPasswordScreen: React.FC<Props> = ({ navigation }) => {
  const { themeColors: colors } = useAppTheme();
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [resetModalVisible, setResetModalVisible] = useState(false);
  // The backend re-issues a one-time "reset ticket" when the OTP verifies — that ticket, not the
  // code the user typed, is what actually gets submitted to reset-password. See backend/README.md.
  const [resetTicket, setResetTicket] = useState<string>();
  const { remaining: cooldown, start: startCooldown } = useCooldown(RESEND_COOLDOWN_SECONDS);

  const handleSend = async () => {
    if (loading) return;
    const value = email.trim();
    if (!value) {
      setError('Please enter your email');
      return;
    }
    if (!isValidEmail(value)) {
      setError('Enter a valid email address');
      return;
    }
    setError(undefined);
    setLoading(true);
    try {
      await authApi.forgotPassword(value);
      setStep('otp');
      startCooldown();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not send the verification code');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    if (loading) return;
    if (code.length < OTP_LENGTH) {
      setError('Enter the full 6-digit code');
      return;
    }
    setError(undefined);
    setLoading(true);
    try {
      const ticket = await authApi.verifyResetOtp(email.trim(), code);
      setResetTicket(ticket);
      setResetModalVisible(true);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Invalid or expired code');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0) return;
    setCode('');
    setError(undefined);
    startCooldown();
    try {
      await authApi.forgotPassword(email.trim());
    } catch {
      // Cooldown already started optimistically — a resend failure isn't worth blocking the UI for.
    }
  };

  const handleChangeEmail = () => {
    setStep('email');
    setCode('');
    setError(undefined);
  };

  const handleReset = async (newPassword: string) => {
    if (!resetTicket) throw new Error('Verification expired — please request a new code');
    await authApi.resetPassword(email.trim(), resetTicket, newPassword);
    setResetModalVisible(false);
    navigation.reset({ index: 0, routes: [{ name: 'SignIn' }] });
  };

  const isOtpStep = step === 'otp';

  return (
    <KeyboardAwareScreen topSpacing={20} bottomSpacing={16}>
      <AuthHeader
        icon={isOtpStep ? 'mail' : 'lock'}
        title={isOtpStep ? 'Verify Your Email' : 'Forgot Password'}
        subtitle={
          isOtpStep
            ? `Enter the 6-digit code we sent to\n${email}`
            : 'Enter your email and we will send you a verification code.'
        }
        onBack={() => navigation.goBack()}
      />

      <Card style={styles.cardForm}>
        {!isOtpStep ? (
          <>
            <Input
              label="Email"
              required
              placeholder="you@pharmacy.com"
              value={email}
              onChangeText={(t) => {
                setEmail(t);
                setError(undefined);
              }}
              leftIcon="mail"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="go"
              onSubmitEditing={handleSend}
              editable={!loading}
              error={error}
            />
            <View style={styles.buttonWrap}>
              <Button title="Send Verification Code" onPress={handleSend} loading={loading} />
            </View>
          </>
        ) : (
          <>
            <OtpInput
              length={OTP_LENGTH}
              value={code}
              onChangeText={(t) => {
                setCode(t);
                setError(undefined);
              }}
              error={!!error}
              editable={!loading}
            />
            {error ? (
              <Text style={[styles.error, { color: colors.error }]} accessibilityRole="alert">
                {error}
              </Text>
            ) : null}
            <View style={styles.buttonWrap}>
              <Button title="Verify Code" onPress={handleVerify} loading={loading} />
            </View>
            <View style={styles.resendRow}>
              <Text style={[styles.resendText, { color: colors.textSecondary }]}>
                Didn't get the code?{' '}
              </Text>
              <Text
                style={[
                  styles.link,
                  { color: cooldown > 0 ? colors.textDisabled : colors.primary },
                ]}
                onPress={cooldown > 0 ? undefined : handleResend}
                accessibilityRole="button"
                accessibilityState={{ disabled: cooldown > 0 }}
              >
                {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend'}
              </Text>
            </View>
          </>
        )}
      </Card>

      <View style={styles.footer}>
        {isOtpStep ? (
          <>
            <Text style={[styles.footerText, { color: colors.textSecondary }]}>
              Wrong email?{' '}
            </Text>
            <Text
              style={[styles.link, { color: colors.primary }]}
              onPress={handleChangeEmail}
              accessibilityRole="button"
            >
              Change it
            </Text>
          </>
        ) : (
          <>
            <Text style={[styles.footerText, { color: colors.textSecondary }]}>
              Remember your password?{' '}
            </Text>
            <Text
              style={[styles.link, { color: colors.primary }]}
              onPress={() => navigation.navigate('SignIn')}
              accessibilityRole="button"
            >
              Sign In
            </Text>
          </>
        )}
      </View>

      <View style={styles.spacer} />

      <Text style={[styles.version, { color: colors.textDisabled }]}>
        Pharmatech POS · v1.0.0
      </Text>

      <AppModal visible={resetModalVisible} onClose={() => setResetModalVisible(false)}>
        <ResetPasswordModal visible={resetModalVisible} onSubmit={handleReset} />
      </AppModal>
    </KeyboardAwareScreen>
  );
};

const styles = StyleSheet.create({
  cardForm: {
    width: '100%',
    padding: 20,
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  error: {
    marginTop: 10,
    fontSize: 12.5,
    fontWeight: '500',
    textAlign: 'center',
  },
  buttonWrap: {
    marginTop: 12,
  },
  resendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    marginTop: 16,
  },
  resendText: {
    fontSize: 14.5,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 24,
  },
  footerText: {
    fontSize: 14.5,
  },
  link: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  spacer: {
    flexGrow: 1,
    minHeight: 24,
  },
  version: {
    textAlign: 'center',
    fontSize: 12,
  },
});
