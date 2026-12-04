import React, { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { Text } from '../../components/ThemedText';
import { BigTitle, Button, FadeIn, Field, Lead, Screen } from '../../components/ui';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { IdCard, Lock, Smartphone, Sparkles } from 'lucide-react-native';
import { authService } from '../../services/firebaseService';
import { COLORS } from '../../theme/COLORS';
import { DEV_FEATURES } from '../../config/devFeatures';

WebBrowser.maybeCompleteAuthSession();

const GoogleMark = ({ color, size }) => <Text style={{ color, fontSize: size, fontWeight: '900' }}>G</Text>;

const LoginScreen = ({ navigation }) => {
  const actionOwner = useRef({ mounted: false, kind: null, response: null });
  useEffect(() => { const owner=actionOwner.current;owner.mounted=true;return()=>{owner.mounted=false;}; }, []);
  const [accountId, setAccountId] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState('');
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
    owner.kind='quick';
    setLoading('quick');
    try {
      const account = await authService.createQuickAccount();
      Alert.alert(
        'Development account created',
        `Save these credentials now. They are not stored in your profile.\n\nAccount ID: ${account.accountId}\nPassword: ${account.password}`,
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
    if (!accountId.trim() || password.length < 6) {
      Alert.alert('Enter account details', 'Use your numeric Account ID and 6-character password.');
      return;
    }
    owner.kind='account';
    setLoading('account');
    try {
      await authService.loginWithAccount(accountId, password);
    } catch (error) {
      if(owner.mounted)Alert.alert('Login failed',
        ['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found'].includes(error?.code)
          ? 'The Account ID or password is incorrect.'
          : 'Sign-in could not be completed. Check your connection and try again.');
    } finally {
      owner.kind=null;
      if(owner.mounted)setLoading('');
    }
  };

  const googleLogin = async () => {
    const owner=actionOwner.current;
    if(!owner.mounted || owner.kind)return;
    if (!googleClientId) {
      Alert.alert(
        'Google login needs configuration',
        'Add EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID and the platform Google client ID to the Expo environment.',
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
          <Lead>Log in with your Amira ID or the way you signed up.</Lead>
        </FadeIn>
        <FadeIn index={1}>
          <Field label="Amira ID" icon={IdCard} value={accountId} onChangeText={(value) => setAccountId(value.replace(/\D/g, ''))} placeholder="Account ID" keyboardType="number-pad" editable={!busy} accessibilityLabel="Account ID" />
          <Field label="Password" icon={Lock} value={password} onChangeText={setPassword} placeholder="Password" secureTextEntry autoCapitalize="none" editable={!busy} accessibilityLabel="Password" />
          <View style={{ height: 8 }} />
          <Button title="Log in to account" onPress={accountLogin} disabled={busy && loading !== 'account'} loading={loading === 'account'} />
          <Text style={styles.or}>or</Text>
          <Button variant="ghost" icon={GoogleMark} title="Continue with Google" onPress={googleLogin} disabled={busy || !request} loading={loading === 'google'} />
          <View style={{ height: 10 }} />
          <Button variant="ghost" icon={Smartphone} title="Continue with phone" onPress={() => navigation?.navigate?.('PhoneLogin')} disabled={busy} />
          {DEV_FEATURES.enableQuickLogin ? <>
            <View style={{ height: 10 }} />
            <Button variant="ghost" icon={Sparkles} title="Create a test account" accessibilityLabel="Quick login" onPress={quickLogin} disabled={busy && loading !== 'quick'} loading={loading === 'quick'} />
            <Text style={styles.legal}>Development only. Save the generated credentials when shown.</Text>
          </> : null}
          <Text style={styles.legal}>18+ only. By continuing you agree to the Terms and Privacy Policy and the Community Guidelines.</Text>
        </FadeIn>
      </Screen>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  logo: { fontSize: 44, fontWeight: '800', color: COLORS.primary, letterSpacing: -0.5 },
  or: { textAlign: 'center', color: COLORS.textSecondary, fontSize: 13, marginVertical: 18 },
  legal: { fontSize: 11.5, color: COLORS.textSecondary, textAlign: 'center', marginTop: 12, marginHorizontal: 10, lineHeight: 17 },
});

export default LoginScreen;
