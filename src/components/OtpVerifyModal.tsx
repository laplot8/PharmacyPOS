import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../theme';
import { useCooldown } from '../hooks/useCooldown';
import { Icon } from './Icon';
import { OtpInput } from './OtpInput';
import { Button } from './Button';

interface OtpVerifyModalProps {
  visible: boolean;
  email: string;
  onClose: () => void;
  onVerified: () => void;
}

const OTP_LENGTH = 6;
const RESEND_COOLDOWN_SECONDS = 30;

/** OTP entry as a floating modal (not a full screen) — see MEMORY.md
 * "AUTH FLOW". Used after SignUp submits, to verify the new account's email. */
export const OtpVerifyModal: React.FC<OtpVerifyModalProps> = ({
  visible,
  email,
  onClose,
  onVerified,
}) => {
  const { themeColors: c } = useAppTheme();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const { remaining: cooldown, start: startCooldown, reset: resetCooldown } = useCooldown(
    RESEND_COOLDOWN_SECONDS,
  );

  useEffect(() => {
    if (visible) {
      setCode('');
      setError(undefined);
      setLoading(false);
      startCooldown();
    } else {
      resetCooldown();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const handleVerify = () => {
    if (loading) return;
    if (code.length < OTP_LENGTH) {
      setError('Enter the full 6-digit code');
      return;
    }
    setError(undefined);
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      onVerified();
    }, 900);
  };

  const handleResend = () => {
    if (cooldown > 0) return;
    setCode('');
    setError(undefined);
    startCooldown();
  };

  return (
    <View style={styles.content}>
      <View style={styles.topRow}>
        <View style={[styles.iconWrap, { backgroundColor: c.primaryLight }]}>
          <Icon name="mail" size={26} color={c.primary} />
        </View>
        <Pressable
          style={({ pressed }) => [
            styles.closeBtn,
            { backgroundColor: c.surface, borderColor: c.border },
            pressed && styles.closeBtnPressed,
          ]}
          onPress={onClose}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Close"
        >
          <Icon name="close" size={18} color={c.text} />
        </Pressable>
      </View>

      <Text style={[styles.title, { color: c.text }]}>Verify Your Email</Text>
      <Text style={[styles.subtitle, { color: c.textSecondary }]}>
        {`Enter the 6-digit code we sent to\n${email || 'your email'}`}
      </Text>

      <View style={styles.otpWrap}>
        <OtpInput length={OTP_LENGTH} value={code} onChangeText={setCode} error={!!error} editable={!loading} />
      </View>
      {error ? (
        <Text style={[styles.error, { color: c.error }]} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}

      <View style={styles.buttonWrap}>
        <Button title="Verify & Continue" onPress={handleVerify} loading={loading} />
      </View>

      <View style={styles.resendRow}>
        <Text style={[styles.resendText, { color: c.textSecondary }]}>Didn't get the code? </Text>
        <Text
          style={[styles.link, { color: cooldown > 0 ? c.textDisabled : c.primary }]}
          onPress={cooldown > 0 ? undefined : handleResend}
          accessibilityRole="button"
          accessibilityState={{ disabled: cooldown > 0 }}
        >
          {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend'}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  content: {
    paddingBottom: 8,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  closeBtnPressed: {
    opacity: 0.6,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subtitle: {
    marginTop: 4,
    fontSize: 13.5,
    lineHeight: 18,
  },
  otpWrap: {
    marginTop: 20,
  },
  error: {
    marginTop: 10,
    fontSize: 12.5,
    fontWeight: '500',
  },
  buttonWrap: {
    marginTop: 18,
  },
  resendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    marginTop: 16,
  },
  resendText: {
    fontSize: 13.5,
  },
  link: {
    fontSize: 13.5,
    fontWeight: '700',
  },
});
