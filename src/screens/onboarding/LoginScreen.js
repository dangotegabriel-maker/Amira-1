import React, { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import { Text } from '../../components/ThemedText';
import { Button, FadeIn, Field, useInsets } from '../../components/ui';
import { Lock, Mail, Sparkles } from 'lucide-react-native';
import { authService } from '../../services/firebaseService';
import { COLORS } from '../../theme/COLORS';
import { googleSignInError, useGoogleIdToken } from '../../hooks/useGoogleIdToken';
import TermsConsent from '../../components/TermsConsent';
import WelcomePhotoWall from '../../components/WelcomePhotoWall';

// The four-colour Google "G".
const GoogleMark = ({ size = 18 }) => <Svg width={size + 2} height={size + 2} viewBox="0 0 48 48">
  <Path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
  <Path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
  <Path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
  <Path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
</Svg>;

const LoginScreen = ({ navigation }) => {
  const actionOwner = useRef({ mounted: false, kind: null, response: null });
  useEffect(() => { const owner=actionOwner.current;owner.mounted=true;return()=>{owner.mounted=false;}; }, []);
  const [accountId, setAccountId] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [showEmail, setShowEmail] = useState(false);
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
  const { width, height } = useWindowDimensions();
  const insets = useInsets();
  const wallHeight = Math.round(height * 0.6);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: COLORS.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <WelcomePhotoWall width={width} height={wallHeight} />
      <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { minHeight: height, paddingTop: insets.top + Math.round(height * 0.36), paddingBottom: Math.max(insets.bottom, 12) + 18 }]}>
        <FadeIn>
          <Svg width={170} height={58} accessibilityLabel="amira" accessibilityRole="image">
            <Defs><LinearGradient id="amiraWord" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor={COLORS.primary} /><Stop offset="1" stopColor={COLORS.secondary} /></LinearGradient></Defs>
            <SvgText x="0" y="46" fill="url(#amiraWord)" fontSize="48" fontFamily="Inter_900Black" fontWeight="900" letterSpacing="-1.5">amira</SvgText>
          </Svg>
          <Text accessibilityRole="header" style={styles.headline}>Real people.{'\n'}Face to face.</Text>
          <Text style={styles.tagline}>Video chat with real, verified people.</Text>
          <Text style={styles.illustrative}>Photos shown are illustrative.</Text>
        </FadeIn>
        <FadeIn index={1} style={{ marginTop: 18 }}>
          <TermsConsent checked={agreed} onChange={(value) => { setAgreed(value); if (value) setNeedsAgreement(false); }} navigation={navigation} highlight={needsAgreement} />
          <View style={{ height: 12 }} />
          <Button variant="white" icon={GoogleMark} title="Continue with Google" textStyle={styles.googleText} onPress={googleLogin} disabled={busy} loading={loading === 'google'} />
          <View style={{ height: 10 }} />
          <Button variant="ghost" icon={Sparkles} title="Quick login" accessibilityLabel="Quick login" style={styles.glass} onPress={quickLogin} disabled={busy && loading !== 'quick'} loading={loading === 'quick'} />
          <Text style={styles.legal}>No email needed. You can save a login later, and you stay signed in on this phone.</Text>
          {showEmail ? <>
            <Text style={styles.or}>Log in with the email you saved</Text>
            <Field label="Email" icon={Mail} value={accountId} onChangeText={(value) => setAccountId(value.replace(/\s/g, ''))} placeholder="Email" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} editable={!busy} accessibilityLabel="Email" />
            <Field label="Password" icon={Lock} value={password} onChangeText={setPassword} placeholder="Password" secureTextEntry autoCapitalize="none" editable={!busy} accessibilityLabel="Password" />
            <Text style={styles.forgot} accessibilityRole="link" onPress={() => navigation?.navigate?.('ForgotPassword')}>Forgot password?</Text>
            <View style={{ height: 12 }} />
            <Button variant="ghost" title="Log in to account" onPress={accountLogin} disabled={busy && loading !== 'account'} loading={loading === 'account'} />
          </> : <Text style={styles.savedLink} accessibilityRole="link" onPress={() => setShowEmail(true)}>Saved an email login? <Text style={styles.savedLinkAccent}>Log in with email</Text></Text>}
        </FadeIn>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  content: { paddingHorizontal: 22, justifyContent: 'flex-end' },
  headline: { fontSize: 30, fontWeight: '800', color: COLORS.text, letterSpacing: -0.6, lineHeight: 35, marginTop: 6 },
  tagline: { fontSize: 14, color: COLORS.textSecondary, marginTop: 8 },
  illustrative: { fontSize: 11, color: 'rgba(152,145,156,0.75)', marginTop: 4 },
  googleText: { color: '#16131A' },
  glass: { backgroundColor: 'rgba(255,255,255,0.08)', borderColor: 'rgba(255,255,255,0.16)' },
  savedLinkAccent: { color: '#FF8FAB', fontWeight: '700', textDecorationLine: 'none' },
  or: { textAlign: 'center', color: COLORS.textSecondary, fontSize: 13, marginVertical: 18 },
  forgot: { alignSelf: 'flex-end', color: COLORS.primary, fontWeight: '700', fontSize: 13.5, marginTop: 10, paddingVertical: 4 },
  savedLink: { textAlign: 'center', color: 'rgba(246,243,245,0.8)', fontSize: 13, fontWeight: '600', marginTop: 18, paddingVertical: 6 },
  legal: { fontSize: 11.5, color: COLORS.textSecondary, textAlign: 'center', marginTop: 12, marginHorizontal: 10, lineHeight: 17 },
});

export default LoginScreen;
