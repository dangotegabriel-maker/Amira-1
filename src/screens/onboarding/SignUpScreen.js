import React, { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { Lock, Mail } from 'lucide-react-native';
import { Text } from '../../components/ThemedText';
import { AppHeader, BigTitle, Button, FadeIn, Field, Lead, Screen } from '../../components/ui';
import TermsConsent from '../../components/TermsConsent';
import { authService } from '../../services/firebaseService';
import { COLORS } from '../../theme/COLORS';

const SIGN_UP_ERRORS = {
  'auth/email-already-in-use': 'An account already uses this email. Go back and log in, or tap "Forgot password?".',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/weak-password': 'Use at least 8 characters for your password.',
  'auth/network-request-failed': 'No connection. Check your internet and try again.',
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
};

// New accounts: email and password. Name, birthday and the rest are asked next.
const SignUpScreen = ({ navigation }) => {
  const mounted = useRef(false);
  const busyRef = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [needsAgreement, setNeedsAgreement] = useState(false);
  const [loading, setLoading] = useState(false);

  const createAccount = async () => {
    if (busyRef.current) return;
    if (!agreed) {
      setNeedsAgreement(true);
      Alert.alert('Please confirm first', 'Tick the box to confirm you are 18 or older and agree to the Terms, Privacy Policy and Community Guidelines.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { Alert.alert('Check your email', 'Enter a valid email address.'); return; }
    if (password.length < 8) { Alert.alert('Choose a longer password', 'Use at least 8 characters.'); return; }
    if (password !== confirm) { Alert.alert('Passwords do not match', 'Type the same password in both boxes.'); return; }
    busyRef.current = true; setLoading(true);
    try {
      await authService.signUpWithEmail(email, password);
      // Signed in: the app moves on to profile setup by itself.
    } catch (error) {
      if (mounted.current) Alert.alert('Could not create account', SIGN_UP_ERRORS[error?.code] || error?.message || 'Please try again.');
    } finally {
      busyRef.current = false;
      if (mounted.current) setLoading(false);
    }
  };

  return <KeyboardAvoidingView style={{ flex: 1, backgroundColor: COLORS.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <AppHeader title="" onBack={navigation?.canGoBack?.() ? navigation.goBack : undefined} />
    <Screen>
      <FadeIn>
        <BigTitle>Create your account</BigTitle>
        <Lead>Sign up with your email. You will use it to log in and to reset your password.</Lead>
      </FadeIn>
      <FadeIn index={1}>
        <Field label="Email" icon={Mail} value={email} onChangeText={(v) => setEmail(v.replace(/\s/g, ''))} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" editable={!loading} accessibilityLabel="Email" />
        <Field label="Password" icon={Lock} value={password} onChangeText={setPassword} placeholder="At least 8 characters" secureTextEntry autoCapitalize="none" editable={!loading} accessibilityLabel="Password" />
        <Field label="Confirm password" icon={Lock} value={confirm} onChangeText={setConfirm} placeholder="Type it again" secureTextEntry autoCapitalize="none" editable={!loading} accessibilityLabel="Confirm password" />
        <TermsConsent checked={agreed} onChange={(v) => { setAgreed(v); if (v) setNeedsAgreement(false); }} navigation={navigation} highlight={needsAgreement} />
        <View style={{ height: 14 }} />
        <Button title="Create account" onPress={createAccount} loading={loading} />
        <Text style={styles.switch} onPress={() => navigation?.goBack?.()}>Already have an account? <Text style={styles.switchLink}>Log in</Text></Text>
      </FadeIn>
    </Screen>
  </KeyboardAvoidingView>;
};

const styles = StyleSheet.create({
  switch: { textAlign: 'center', color: COLORS.textSecondary, marginTop: 18, fontSize: 14 },
  switchLink: { color: COLORS.primary, fontWeight: '700' },
});

export default SignUpScreen;
