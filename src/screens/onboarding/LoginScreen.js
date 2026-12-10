import React, { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { Text } from '../../components/ThemedText';
import { BigTitle, Button, FadeIn, Field, Lead, Screen } from '../../components/ui';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { IdCard, Lock, Smartphone, Sparkles, UserPlus } from 'lucide-react-native';
import { authService } from '../../services/firebaseService';
import { COLORS } from '../../theme/COLORS';
import { DEV_FEATURES } from '../../config/devFeatures';
import TermsConsent from '../../components/TermsConsent';

WebBrowser.maybeCompleteAuthSession();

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
  const googleClientId =
    process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ||
    process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID ||
    '';

  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    clientId: googleClientId || 'google-client-id-not-configured',
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || googleClientId || undefined,
    androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || googleClientId || undefined,
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || googleClientId || undefined,
  });

  useEffect(() => {
    const finishGoogleLogin = async () => {
      const owner=actionOwner.current;
      if (!owner.mounted || owner.kind !== 'google' || response?.type !== 'success' || owner.response===response) return;
      owner.response=response;
      const idToken = response.authentication?.idToken || response.params?.id_token;
      setLoading('google');
      try {
        await authService.loginWithGoogleToken(idToken);
      } catch (error) {
        if(owner.mounted) Alert.alert('Google login failed', error.message || 'Please try again.');
      } finally {
        owner.kind=null;
        if(owner.mounted)setLoading('');
      }
    };
    finishGoogleLogin();
  }, [response]);

  const quickLogin = async () => {
    const owner=actionOwner.current;
    if(!owner.mounted || owner.kind)return;
    if(!requireAgreement())return;
    owner.kind='quick';
    setLoading('quick');
    try {
      const account = await authService.createQuickAccount();
      Alert.alert(
        'Test account created',
        `Save these credentials now. They are not stored in your profile. Log in later with this Account ID and password.\n\nAccount ID: ${account.accountId}\nPassword: ${account.password}`,
      );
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
      Alert.alert('Enter account details', 'Enter your Account ID or email, and your password.');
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
            ? 'The Account ID, email or password is incorrect. Tap "Forgot password?" if you signed up with email, or create a new account.'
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
    if (!googleClientId) {
      Alert.alert(
        'Google sign-in is not available yet',
        'Please create an account with your email, or log in with your Account ID or email.',
      );
      return;
    }
    owner.kind='google';setLoading('google');
    try { const result=await promptAsync();if(result?.type!=='success'){owner.kind=null;if(owner.mounted)setLoading('');} }
    catch(error){owner.kind=null;if(owner.mounted){setLoading('');Alert.alert('Google login failed',error.message||'Please try again.');}}
  };

  const busy = Boolean(loading);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: COLORS.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen top contentStyle={{ paddingTop: 30 }}>
        <FadeIn>
          <Text style={styles.logo}>amira</Text>
          <BigTitle>Welcome back</BigTitle>
          <Lead>Log in with your Account ID or email, or the way you signed up.</Lead>
        </FadeIn>
        <FadeIn index={1}>
          <Field label="Account ID or email" icon={IdCard} value={accountId} onChangeText={(value) => setAccountId(value.replace(/\s/g, ''))} placeholder="Account ID or email" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} editable={!busy} accessibilityLabel="Account ID or email" />
          <Field label="Password" icon={Lock} value={password} onChangeText={setPassword} placeholder="Password" secureTextEntry autoCapitalize="none" editable={!busy} accessibilityLabel="Password" />
          <Text style={styles.forgot} accessibilityRole="link" onPress={() => navigation?.navigate?.('ForgotPassword')}>Forgot password?</Text>
          <TermsConsent checked={agreed} onChange={(value) => { setAgreed(value); if (value) setNeedsAgreement(false); }} navigation={navigation} highlight={needsAgreement} />
          <View style={{ height: 12 }} />
          <Button title="Log in to account" onPress={accountLogin} disabled={busy && loading !== 'account'} loading={loading === 'account'} />
          <Text style={styles.or}>or</Text>
          <Button variant="ghost" icon={GoogleMark} title="Continue with Google" onPress={googleLogin} disabled={busy || !request} loading={loading === 'google'} />
          <View style={{ height: 10 }} />
          <Button variant="ghost" icon={Smartphone} title="Continue with phone number" onPress={() => { if (requireAgreement()) navigation?.navigate?.('PhoneLogin'); }} disabled={busy} />
          {DEV_FEATURES.enableQuickLogin ? <>
            <View style={{ height: 10 }} />
            <Button variant="ghost" icon={Sparkles} title="Create a test account" accessibilityLabel="Quick login" onPress={quickLogin} disabled={busy && loading !== 'quick'} loading={loading === 'quick'} />
            <Text style={styles.legal}>For testing. Save the Account ID and password it shows you.</Text>
          </> : null}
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
