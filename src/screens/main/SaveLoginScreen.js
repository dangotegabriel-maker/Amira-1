import React, { useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { Lock, LogOut, Mail, ShieldCheck } from 'lucide-react-native';
import { Text } from '../../components/ThemedText';
import { BigTitle, Button, Field, Lead, Screen } from '../../components/ui';
import { useUser } from '../../context/UserContext';
import { authService } from '../../services/firebaseService';
import { useGoogleIdToken } from '../../hooks/useGoogleIdToken';
import { COLORS } from '../../theme/COLORS';

const GoogleMark = ({ color, size }) => <Text style={{ color, fontSize: size, fontWeight: '900' }}>G</Text>;

const friendly = (error) => ({
  'auth/email-already-in-use': 'That email already has an Amira account. Use a different email.',
  'auth/credential-already-in-use': 'That Google account already has an Amira account. Use a different one.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/weak-password': 'Use at least 8 characters for your password.',
  'auth/requires-recent-login': 'Please try again.',
}[error?.code] || error?.message || 'Your login could not be saved. Please try again.');

// Quick login accounts have no email or password. This screen lets a guest
// keep their account (Credits, chats, profile) by saving a login before they
// log out. `leaving` is set when they arrived here by tapping Log out.
const SaveLoginScreen = ({ navigation, route }) => {
  const leaving = route?.params?.leaving === true;
  const { terminateSession } = useUser();
  const google = useGoogleIdToken();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState('');
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);

  const done = () => {
    if (leaving) {
      Alert.alert('Login saved', 'Next time, log in with it to get back to this account.', [
        { text: 'Log out now', onPress: () => terminateSession().catch(() => undefined) },
        { text: 'Stay signed in', style: 'cancel', onPress: () => navigation?.goBack?.() },
      ]);
    } else {
      Alert.alert('Login saved', 'You can now log in to this account from any phone.');
      navigation?.goBack?.();
    }
  };

  const run = async (kind, action) => {
    if (busy) return;
    setBusy(kind);
    try { if (await action()) done(); }
    catch (error) { if (mounted.current) Alert.alert('Not saved', friendly(error)); }
    finally { if (mounted.current) setBusy(''); }
  };

  const saveEmail = () => run('email', async () => { await authService.saveGuestLogin(email, password); return true; });
  const saveGoogle = () => run('google', async () => {
    if (!google.available) { Alert.alert('Google sign-in is in the installed app', 'Google works in the installed Amira app, not in Expo Go. Save an email and password for now.'); return false; }
    const token = await google.getIdToken();
    if (!token) return false;
    await authService.saveGuestWithGoogle(token);
    return true;
  });
  const leaveWithoutSaving = () => Alert.alert('Log out without saving?', 'This account has no login, so you will not be able to get back into it. Its Credits, chats and profile will be lost.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Log out anyway', style: 'destructive', onPress: () => terminateSession().catch(() => Alert.alert('Unable to log out', 'Please try again.')) },
  ]);

  return <Screen>
    <View style={styles.icon}><ShieldCheck color={COLORS.primary} size={40} /></View>
    <BigTitle>{leaving ? 'Save your login first' : 'Save your login'}</BigTitle>
    <Lead>You're using Quick login. Add an email and password, or Google, so you can get back to this account with its Credits, chats and profile.</Lead>
    <Button icon={GoogleMark} variant="ghost" title="Save with Google" onPress={saveGoogle} disabled={Boolean(busy)} loading={busy === 'google'} style={{ marginTop: 18 }} />
    <Text style={styles.or}>or</Text>
    <Field label="Email" icon={Mail} value={email} onChangeText={(value) => setEmail(value.replace(/\s/g, ''))} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} editable={!busy} accessibilityLabel="Email" />
    <Field label="Password" icon={Lock} value={password} onChangeText={setPassword} placeholder="At least 8 characters" secureTextEntry autoCapitalize="none" editable={!busy} accessibilityLabel="Password" />
    <Button title="Save login" onPress={saveEmail} disabled={Boolean(busy)} loading={busy === 'email'} style={{ marginTop: 16 }} />
    {leaving ? <Button variant="ghost" icon={LogOut} title="Log out without saving" onPress={leaveWithoutSaving} disabled={Boolean(busy)} style={{ marginTop: 22 }} textStyle={{ color: COLORS.error || '#E5484D' }} /> : null}
  </Screen>;
};

const styles = StyleSheet.create({
  icon: { alignSelf: 'center', marginTop: 10, marginBottom: 8 },
  or: { textAlign: 'center', color: COLORS.textSecondary, fontSize: 13, marginVertical: 14 },
});

export default SaveLoginScreen;
