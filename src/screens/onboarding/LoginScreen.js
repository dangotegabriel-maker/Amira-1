import React, { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { Text } from '../../components/ThemedText';
import { BigTitle, Button, FadeIn, Field, Lead, Screen } from '../../components/ui';
import { Lock, Mail, Sparkles, UserPlus } from 'lucide-react-native';
import { authService } from '../../services/firebaseService';
import { COLORS } from '../../theme/COLORS';
import { googleSignInError, useGoogleIdToken } from '../../hooks/useGoogleIdToken';
import TermsConsent from '../../components/TermsConsent';

const GoogleMark = ({ color, size }) => <Text style={{ color, fontSize: size, fontWeight: '900' }}>G</Text>;

const LoginScreen = ({ navigation }) => {
  const actionOwner = useRef({ mounted: false, kind: null, response: null });
  useEffect(() => { const owner=actionOwner.current;owner.mounted=true;return()=>{owner.mounted=false;}; }, []);
  const [accountId, setAccountId] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [needsAgreement, setNeedsAgreement] = useState(false);
  const requireAgreement = () => {
    if (agreed) return true;
    setNeedsAgreement(true);
    Alert.alert('Please confirm first', 'Tick the box to confirm you are 18 or older and agree to the Terms, Privacy Policy and Community Guidelines.');
    return false;
  };
  const google = useGoogleIdToken();

  const quickLogin = async () => {
    const owner=actionOwner.current;
    if(!owner.mounted || owner.kind)return;
    if(!requireAgreement())return;
    owner.kind='quick';
    setLoading('quick');
    try {
      await authService.createQuickAccount();
    } catch (error) {
      if(owner.mounted)Alert.alert('Quick login failed', error.message || 'Please try again.');
    } finally {
      owner.kind=null;
      if(owner.mounted)setLoading('');
    }
  };

  const accountLogin = async () => {
    const owner=actionOwner.current;
    if(!owner.mounted || owner.kind)return;
    if(!requireAgreement())return;
    if (!accountId.trim() || password.length < 6) {
      Alert.alert('Enter your login', 'Enter your email and password.');
      return;
    }
    owner.kind='account';
    setLoading('account');
    try {
      await authService.loginWithAccount(accountId, password);
    } catch (error) {
      if(owner.mounted)Alert.alert('Login failed',
        error?.code === 'amira/public-id' ? error.message
          : ['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-email'].includes(error?.code)
            ? 'The email or password is incorrect. Tap "Forgot password?" to reset it, or create a new account.'
            : error?.code === 'auth/too-many-requests'
              ? 'Too many attempts. Wait a few minutes and try again.'
              : 'Sign-in could not be completed. Check your connection and try again.');
    } finally {
      owner.kind=null;
      if(owner.mounted)setLoading('');
    }
  };

  const googleLogin = async () => {
    const owner=actionOwner.current;
    if(!owner.mounted || owner.kind)return;
    if(!requireAgreement())return;
    if (!google.available) {
      Alert.alert('Google sign-in is in the installed app', 'Google sign-in works in the installed Amira app, not in Expo Go. For now, use Quick login or your email.');
      return;
    }
    owner.kind='google';setLoading('google');
    try { const idToken=await google.getIdToken(); if(idToken) await authService.loginWithGoogleToken(idToken); }
    catch(error){ if(owner.mounted)Alert.alert('Google login failed',googleSignInError(error)); }
    finally { owner.kind=null; if(owner.mounted)setLoading(''); }
  };

  const busy = Boolean(loading);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: COLORS.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen top contentStyle={{ paddingTop: 30 }}>
        <FadeIn>
          <Text style={styles.logo}>amira</Text>
          <BigTitle>Welcome</BigTitle>
          <Lead>Continue with Google, jump in with Quick login, or log in with your email.</Lead>
        </FadeIn>
        <FadeIn index={1}>
          <TermsConsent checked={agreed} onChange={(value) => { setAgreed(value); if (value) setNeedsAgreement(false); }} navigation={navigation} highlight={needsAgreement} />
          <View style={{ height: 12 }} />
          <Button icon={GoogleMark} title="Continue with Google" onPress={googleLogin} disabled={busy} loading={loading === 'google'} />
          <View style={{ height: 10 }} />
          <Button variant="ghost" icon={Sparkles} title="Quick login" accessibilityLabel="Quick login" onPress={quickLogin} disabled={busy && loading !== 'quick'} loading={loading === 'quick'} />
          <Text style={styles.legal}>No email needed. You can save a login later, and you stay signed in on this phone.</Text>
          <Text style={styles.or}>or log in with email</Text>
          <Field label="Email" icon={Mail} value={accountId} onChangeText={(value) => setAccountId(value.replace(/\s/g, ''))} placeholder="Email" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} editable={!busy} accessibilityLabel="Email" />
          <Field label="Password" icon={Lock} value={password} onChangeText={setPassword} placeholder="Password" secureTextEntry autoCapitalize="none" editable={!busy} accessibilityLabel="Password" />
          <Text style={styles.forgot} accessibilityRole="link" onPress={() => navigation?.navigate?.('ForgotPassword')}>Forgot password?</Text>
          <View style={{ height: 12 }} />
          <Button variant="ghost" title="Log in to account" onPress={accountLogin} disabled={busy && loading !== 'account'} loading={loading === 'account'} />
          <View style={styles.newHere}>
            <Text style={styles.newHereText}>New to Amira?</Text>
            <Button variant="ghost" icon={UserPlus} title="Create an account" onPress={() => navigation?.navigate?.('SignUp')} disabled={busy} />
          </View>
        </FadeIn>
      </Screen>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  logo: { fontSize: 44, fontWeight: '800', color: COLORS.primary, letterSpacing: -0.5 },
  or: { textAlign: 'center', color: COLORS.textSecondary, fontSize: 13, marginVertical: 18 },
  forgot: { alignSelf: 'flex-end', color: COLORS.primary, fontWeight: '700', fontSize: 13.5, marginTop: 10, paddingVertical: 4 },
  newHere: { marginTop: 26, paddingTop: 18, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border, gap: 10 },
  newHereText: { textAlign: 'center', color: COLORS.text, fontWeight: '700', fontSize: 15 },
  legal: { fontSize: 11.5, color: COLORS.textSecondary, textAlign: 'center', marginTop: 12, marginHorizontal: 10, lineHeight: 17 },
});

export default LoginScreen;
