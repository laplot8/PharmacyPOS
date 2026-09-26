import React, { useRef, useState } from 'react';
import { StyleSheet, Text, TextInputInstance, View } from 'react-native';
import { useAppTheme } from '../../theme';
import { AuthHeader } from '../../components/AuthHeader';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { KeyboardAwareScreen } from '../../components/KeyboardAwareScreen';
import { useToast } from '../../components/Toast';
import * as authApi from '../../api/auth.api';
import { ApiError } from '../../api/client';

interface Props {
  navigation: { goBack: () => void };
}

/** Reachable from Settings → My Profile (main stack, authenticated). */
export const ChangePasswordScreen: React.FC<Props> = ({ navigation }) => {
  const { themeColors: colors } = useAppTheme();
  const toast = useToast();
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{
    current?: string;
    password?: string;
    confirm?: string;
  }>({});
  const passwordRef = useRef<TextInputInstance>(null);
  const confirmRef = useRef<TextInputInstance>(null);

  const validate = () => {
    const next: typeof errors = {};
    if (!current) next.current = 'Enter your current password';
    if (!password || password.length < 8) next.password = 'Use at least 8 characters';
    else if (password === current) next.password = 'New password must be different';
    if (confirm !== password) next.confirm = 'Passwords do not match';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleChange = async () => {
    if (loading) return;
    if (!validate()) return;
    setLoading(true);
    try {
      await authApi.changePassword(current, password);
      toast.show('Password updated successfully');
      navigation.goBack();
    } catch (e) {
      const message = e instanceof ApiError ? e.message : 'Could not update password';
      if (e instanceof ApiError && e.status === 401) setErrors({ current: message });
      else toast.show(message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAwareScreen topSpacing={12} bottomSpacing={10}>
      <AuthHeader
        icon="lock"
        title="Change Password"
        subtitle="Update your account password."
        onBack={() => navigation.goBack()}
      />

      <Card style={styles.cardForm}>
        <Input
          label="Current Password"
          required
          placeholder="Enter current password"
          value={current}
          onChangeText={setCurrent}
          leftIcon="lock"
          secureTextEntry
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          submitBehavior="submit"
          editable={!loading}
          error={errors.current}
        />
        <Input
          ref={passwordRef}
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
          <Text style={[styles.hint, { color: colors.textDisabled }]}>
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
          onSubmitEditing={handleChange}
          editable={!loading}
          error={errors.confirm}
        />

        <View style={styles.buttonWrap}>
          <Button title="Update Password" onPress={handleChange} loading={loading} />
        </View>
      </Card>

      <View style={styles.spacer} />

      <Text style={[styles.version, { color: colors.textDisabled }]}>
        Pharmatech POS · v1.0.0
      </Text>
    </KeyboardAwareScreen>
  );
};

const styles = StyleSheet.create({
  cardForm: {
    width: '100%',
    padding: 16,
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  hint: {
    marginTop: -6,
    marginBottom: 4,
    marginLeft: 2,
    fontSize: 12,
  },
  buttonWrap: {
    marginTop: 4,
  },
  spacer: {
    flexGrow: 1,
    minHeight: 12,
  },
  version: {
    textAlign: 'center',
    fontSize: 12,
    marginTop: 12,
  },
});
