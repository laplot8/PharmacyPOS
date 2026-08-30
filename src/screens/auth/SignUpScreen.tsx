import React, { useRef, useState } from 'react';
import { StyleSheet, Text, TextInputInstance, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AuthStackParamList } from '../../navigation/AuthNavigator';
import { useAppTheme } from '../../theme';
import { isValidEmail, isValidPhone } from '../../utils/validators';
import { Logo } from '../../components/Logo';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { Checkbox } from '../../components/Checkbox';
import { Card } from '../../components/Card';
import { KeyboardAwareScreen } from '../../components/KeyboardAwareScreen';
import { AppModal } from '../../components/AppModal';
import { OtpVerifyModal } from '../../components/OtpVerifyModal';

type Props = NativeStackScreenProps<AuthStackParamList, 'SignUp'>;

export const SignUpScreen: React.FC<Props> = ({ navigation }) => {
  const { themeColors: colors } = useAppTheme();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [agree, setAgree] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [otpModalVisible, setOtpModalVisible] = useState(false);

  const emailRef = useRef<TextInputInstance>(null);
  const phoneRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const confirmRef = useRef<TextInputInstance>(null);

  const validate = () => {
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = 'Full name is required';
    if (!email.trim()) next.email = 'Email is required';
    else if (!isValidEmail(email)) next.email = 'Enter a valid email address';
    if (!phone.trim()) next.phone = 'Phone number is required';
    else if (!isValidPhone(phone)) next.phone = 'Enter a valid phone number';
    if (!password || password.length < 6) next.password = 'Use at least 6 characters';
    if (confirm !== password) next.confirm = 'Passwords do not match';
    if (!agree) next.agree = 'Please accept the terms to continue';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSignUp = () => {
    if (loading) return;
    if (!validate()) return;
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setOtpModalVisible(true);
    }, 900);
  };

  const handleVerified = () => {
    setOtpModalVisible(false);
    navigation.replace('SignIn');
  };

  return (
    <KeyboardAwareScreen topSpacing={40} bottomSpacing={12}>
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <Logo size={44} />
          <Text style={[styles.brandName, { color: colors.text }]}>
            Pharmatech <Text style={{ color: colors.primary }}>POS</Text>
          </Text>
        </View>
        <Text style={[styles.title, { color: colors.text }]}>Create Account</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Set up your pharmacy workspace
        </Text>
      </View>

      <Card style={styles.cardForm}>
        <Input
          label="Full Name"
          required
          placeholder="Jane Doe"
          value={name}
          onChangeText={setName}
          leftIcon="user"
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          onSubmitEditing={() => emailRef.current?.focus()}
          submitBehavior="submit"
          editable={!loading}
          error={errors.name}
        />
        <Input
          ref={emailRef}
          label="Email"
          required
          placeholder="you@pharmacy.com"
          value={email}
          onChangeText={setEmail}
          leftIcon="mail"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          onSubmitEditing={() => phoneRef.current?.focus()}
          submitBehavior="submit"
          editable={!loading}
          error={errors.email}
        />
        <Input
          ref={phoneRef}
          label="Phone Number"
          required
          placeholder="+92 300 0000000"
          value={phone}
          onChangeText={setPhone}
          leftIcon="phone"
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          submitBehavior="submit"
          editable={!loading}
          error={errors.phone}
        />

        <Input
          ref={passwordRef}
          label="Password"
          required
          placeholder="Create a password"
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
            Must be at least 6 characters
          </Text>
        ) : null}
        <Input
          ref={confirmRef}
          label="Confirm Password"
          required
          placeholder="Re-enter password"
          value={confirm}
          onChangeText={setConfirm}
          leftIcon="lock"
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={handleSignUp}
          editable={!loading}
          error={errors.confirm}
        />

        <View style={styles.termsRow}>
          <Checkbox checked={agree} onPress={() => setAgree((v) => !v)} />
          <Text style={[styles.termsText, { color: colors.textSecondary }]}>
            I agree to the{' '}
            <Text style={[styles.termsLink, { color: colors.primary }]}>Terms</Text> &{' '}
            <Text style={[styles.termsLink, { color: colors.primary }]}>Privacy Policy</Text>
          </Text>
        </View>
        {errors.agree ? (
          <Text style={[styles.agreeError, { color: colors.error }]} accessibilityRole="alert">
            {errors.agree}
          </Text>
        ) : null}

        <View style={styles.buttonWrap}>
          <Button title="Sign Up" onPress={handleSignUp} loading={loading} />
        </View>
      </Card>

      <View style={styles.footer}>
        <Text style={[styles.footerText, { color: colors.textSecondary }]}>
          Already have an account?{' '}
        </Text>
        <Text
          style={[styles.link, { color: colors.primary }]}
          onPress={() => navigation.navigate('SignIn')}
          accessibilityRole="button"
        >
          Sign In
        </Text>
      </View>

      <View style={styles.spacer} />

      <Text style={[styles.version, { color: colors.textDisabled }]}>
        Pharmatech POS · v1.0.0
      </Text>

      <AppModal visible={otpModalVisible} onClose={() => setOtpModalVisible(false)}>
        <OtpVerifyModal
          visible={otpModalVisible}
          email={email}
          onClose={() => setOtpModalVisible(false)}
          onVerified={handleVerified}
        />
      </AppModal>
    </KeyboardAwareScreen>
  );
};

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    marginBottom: 24,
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
  hint: {
    marginTop: -6,
    marginBottom: 8,
    marginLeft: 2,
    fontSize: 12,
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  termsText: {
    marginLeft: 10,
    fontSize: 13,
    flexShrink: 1,
    lineHeight: 18,
  },
  termsLink: {
    fontWeight: '700',
  },
  agreeError: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 6,
    marginLeft: 2,
  },
  buttonWrap: {
    marginTop: 16,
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
