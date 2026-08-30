import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TextInputInstance, View } from 'react-native';
import { useAppTheme } from '../theme';
import { Icon } from './Icon';
import { Input } from './Input';
import { Button } from './Button';

interface ResetPasswordModalProps {
  visible: boolean;
  /** Performs the real password-reset API call — throw to show the error inline instead of closing. */
  onSubmit: (password: string) => Promise<void>;
}

/** New-password form as a floating modal, shown after ForgotPasswordScreen's
 * in-place OTP step verifies. See MEMORY.md "AUTH FLOW". */
export const ResetPasswordModal: React.FC<ResetPasswordModalProps> = ({ visible, onSubmit }) => {
  const { themeColors: c } = useAppTheme();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ password?: string; confirm?: string; form?: string }>({});
  const confirmRef = useRef<TextInputInstance>(null);

  useEffect(() => {
    if (visible) {
      setPassword('');
      setConfirm('');
      setErrors({});
      setLoading(false);
    }
  }, [visible]);

  const validate = () => {
    const next: typeof errors = {};
    if (!password || password.length < 8) next.password = 'Use at least 8 characters';
    if (confirm !== password) next.confirm = 'Passwords do not match';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleReset = async () => {
    if (loading) return;
    if (!validate()) return;
    setLoading(true);
    try {
      await onSubmit(password);
    } catch (e) {
      setErrors({ form: e instanceof Error ? e.message : 'Could not reset password' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.content}>
      <View style={[styles.iconWrap, { backgroundColor: c.primaryLight }]}>
        <Icon name="lock" size={26} color={c.primary} />
      </View>
      <Text style={[styles.title, { color: c.text }]}>Reset Password</Text>
      <Text style={[styles.subtitle, { color: c.textSecondary }]}>
        Create a new password for your account.
      </Text>

      <View style={styles.formWrap}>
        <Input
          label="New Password"
          required
          placeholder="Create a new password"
          value={password}
          onChangeText={setPassword}
          leftIcon="lock"
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="next"
          onSubmitEditing={() => confirmRef.current?.focus()}
          submitBehavior="submit"
          editable={!loading}
          error={errors.password}
        />
        {!errors.password ? (
          <Text style={[styles.hint, { color: c.textDisabled }]}>
            Must be at least 8 characters
          </Text>
        ) : null}
        <Input
          ref={confirmRef}
          label="Confirm New Password"
          required
          placeholder="Re-enter new password"
          value={confirm}
          onChangeText={setConfirm}
          leftIcon="lock"
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={handleReset}
          editable={!loading}
          error={errors.confirm}
        />
      </View>

      {errors.form ? (
        <Text style={[styles.formError, { color: c.error }]} accessibilityRole="alert">
          {errors.form}
        </Text>
      ) : null}

      <View style={styles.buttonWrap}>
        <Button title="Reset Password" onPress={handleReset} loading={loading} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  content: {
    alignItems: 'center',
    paddingBottom: 8,
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subtitle: {
    marginTop: 4,
    fontSize: 13.5,
    textAlign: 'center',
  },
  formWrap: {
    width: '100%',
    marginTop: 20,
  },
  hint: {
    marginTop: -6,
    marginBottom: 8,
    marginLeft: 2,
    fontSize: 12,
  },
  buttonWrap: {
    width: '100%',
    marginTop: 8,
  },
  formError: {
    marginTop: 12,
    fontSize: 12.5,
    fontWeight: '500',
    textAlign: 'center',
  },
});
