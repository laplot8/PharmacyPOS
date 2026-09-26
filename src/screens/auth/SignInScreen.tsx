import React, { useRef, useState } from 'react';
import { StyleSheet, Text, TextInputInstance, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AuthStackParamList } from '../../navigation/AuthNavigator';
import { useAppTheme } from '../../theme';
import { isValidEmail } from '../../utils/validators';
import { Logo } from '../../components/Logo';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { Checkbox } from '../../components/Checkbox';
import { Card } from '../../components/Card';
import { OtpInput } from '../../components/OtpInput';
import { KeyboardAwareScreen } from '../../components/KeyboardAwareScreen';
import { useAuth } from '../../auth/AuthContext';
import { useToast } from '../../components/Toast';

type Props = NativeStackScreenProps<AuthStackParamList, 'SignIn'>;

export const SignInScreen: React.FC<Props> = ({ navigation }) => {
  const { themeColors: colors } = useAppTheme();
  const { signIn } = useAuth();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const passwordRef = useRef<TextInputInstance>(null);

  // Set once the server responds `requiresTwoFactor` — swaps the card to a 6-digit code prompt.
  const [needsTwoFactor, setNeedsTwoFactor] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState('');

  const validate = () => {
    const next: typeof errors = {};
    const value = email.trim();
    if (!value) next.email = 'Email or phone is required';
    else if (!isValidEmail(value) && !/^\+?[0-9\s-]{7,15}$/.test(value))
      next.email = 'Enter a valid email or phone';
    if (!password) next.password = 'Password is required';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSignIn = async () => {
    if (loading) return;
    if (!validate()) return;
    setLoading(true);
    try {
      const result = await signIn(email, password);
      if (result.requiresTwoFactor) {
        setNeedsTwoFactor(true);
        toast.show('Enter your 6-digit authenticator code', 'info');
      }
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Sign in failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyTwoFactor = async () => {
    if (loading || twoFactorCode.length < 6) return;
    setLoading(true);
    try {
      await signIn(email, password, twoFactorCode);
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Invalid code', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAwareScreen topSpacing={48} bottomSpacing={12}>
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <Logo size={44} />
          <Text style={[styles.brandName, { color: colors.text }]}>
            Pharmatech <Text style={{ color: colors.primary }}>POS</Text>
          </Text>
        </View>
        <Text style={[styles.title, { color: colors.text }]}>{needsTwoFactor ? 'Two-Factor Code' : 'Welcome Back'}</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          {needsTwoFactor ? 'Enter the code from your authenticator app' : 'Sign in to your pharmacy workspace'}
        </Text>
      </View>

      {needsTwoFactor ? (
        <Card style={styles.cardForm}>
          <OtpInput length={6} value={twoFactorCode} onChangeText={setTwoFactorCode} editable={!loading} />
          <View style={styles.buttonWrap}>
            <Button title="Verify & Sign In" onPress={handleVerifyTwoFactor} loading={loading} disabled={twoFactorCode.length < 6} />
          </View>
          <Text
            style={[styles.forgotLink, styles.backLink, { color: colors.primary }]}
            onPress={() => {
              setNeedsTwoFactor(false);
              setTwoFactorCode('');
            }}
            accessibilityRole="button"
          >
            Back to sign in
          </Text>
        </Card>
      ) : (
        <Card style={styles.cardForm}>
          <Input
            label="Email or Phone"
            required
            placeholder="you@pharmacy.com"
            value={email}
            onChangeText={setEmail}
            leftIcon="mail"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            textContentType="username"
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
            submitBehavior="submit"
            editable={!loading}
            error={errors.email}
          />
          <Input
            ref={passwordRef}
            label="Password"
            required
            placeholder="Enter your password"
            value={password}
            onChangeText={setPassword}
            leftIcon="lock"
            secureTextEntry
            autoComplete="password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={handleSignIn}
            editable={!loading}
            error={errors.password}
          />

          <View style={styles.row}>
            <Checkbox
              checked={remember}
              onPress={() => setRemember((v) => !v)}
              label="Remember me"
            />
            <Text
              style={[styles.forgotLink, { color: colors.primary }]}
              onPress={() => navigation.navigate('ForgotPassword')}
              accessibilityRole="button"
            >
              Forgot Password?
            </Text>
          </View>

          <View style={styles.buttonWrap}>
            <Button title="Sign In" onPress={handleSignIn} loading={loading} />
          </View>
        </Card>
      )}

      <View style={styles.footer}>
        <Text style={[styles.footerText, { color: colors.textSecondary }]}>
          Don't have an account?{' '}
        </Text>
        <Text
          style={[styles.link, { color: colors.primary }]}
          onPress={() => navigation.navigate('SignUp')}
          accessibilityRole="button"
        >
          Sign Up
        </Text>
      </View>

      <View style={styles.spacer} />

      <Text style={[styles.version, { color: colors.textDisabled }]}>
        Pharmatech POS · v1.0.0
      </Text>
    </KeyboardAwareScreen>
  );
};

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    marginBottom: 28,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 20,
  },
  brandName: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    marginTop: 4,
    fontSize: 14.5,
  },
  cardForm: {
    width: '100%',
    padding: 20,
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  forgotLink: {
    fontSize: 13,
    fontWeight: '600',
  },
  backLink: {
    textAlign: 'center',
    marginTop: 16,
  },
  buttonWrap: {
    marginTop: 8,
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
