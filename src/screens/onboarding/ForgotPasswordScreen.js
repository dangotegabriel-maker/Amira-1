import React, { useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { Mail } from 'lucide-react-native';
import { Text } from '../../components/ThemedText';
import { AppHeader, BigTitle, Button, Card, FadeIn, Field, Lead, Screen } from '../../components/ui';
import { authService } from '../../services/firebaseService';
import { COLORS } from '../../theme/COLORS';

// Sends a Firebase password reset link to the email the account was created with.
const ForgotPasswordScreen = ({ navigation }) => {
  const mounted = useRef(false);
  const busyRef = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const sendLink = async () => {
    if (busyRef.current) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { Alert.alert('Check your email', 'Enter the email you signed up with.'); return; }
    busyRef.current = true; setLoading(true);
    try {
      await authService.sendPasswordReset(email);
      if (mounted.current) setSent(true);
    } catch (error) {
      // Firebase does not reveal whether an email exists; only report real failures.
      if (!mounted.current) return;
      if (error?.code === 'auth/user-not-found') setSent(true);
      else Alert.alert('Could not send the link', error?.code === 'auth/network-request-failed' ? 'No connection. Check your internet and try again.' : error?.code === 'auth/too-many-requests' ? 'Too many attempts. Wait a few minutes and try again.' : 'Please try again.');
    } finally {
      busyRef.current = false;
      if (mounted.current) setLoading(false);
    }
  };

  return <View style={{ flex: 1, backgroundColor: COLORS.background }}>
    <AppHeader title="" onBack={navigation?.canGoBack?.() ? navigation.goBack : undefined} />
    <Screen>
      <FadeIn>
        <BigTitle>Reset your password</BigTitle>
        <Lead>Enter the email you signed up with and we will send you a link to choose a new password.</Lead>
      </FadeIn>
      <FadeIn index={1}>
        {sent ? <Card style={styles.card}>
          <Text style={styles.cardTitle}>Check your inbox</Text>
          <Text style={styles.cardBody}>If an account uses {email.trim()}, a reset link is on its way. Open it, choose a new password, then come back and log in. Check your spam folder if you do not see it.</Text>
        </Card> : <>
          <Field label="Email" icon={Mail} value={email} onChangeText={(v) => setEmail(v.replace(/\s/g, ''))} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} editable={!loading} accessibilityLabel="Email" />
          <View style={{ height: 12 }} />
          <Button title="Send reset link" onPress={sendLink} loading={loading} />
        </>}
        {sent ? <Button title="Back to log in" onPress={() => navigation?.goBack?.()} /> : null}
        <Card style={[styles.card, { marginTop: 18 }]}>
          <Text style={styles.cardTitle}>Log in with an Account ID?</Text>
          <Text style={styles.cardBody}>Account ID logins have no email, so they cannot be reset by link. If you linked Google, use Continue with Google. Otherwise create a new account with your email.</Text>
        </Card>
      </FadeIn>
    </Screen>
  </View>;
};

const styles = StyleSheet.create({
  card: { marginBottom: 12 },
  cardTitle: { color: COLORS.text, fontWeight: '700', fontSize: 15 },
  cardBody: { color: COLORS.textSecondary, marginTop: 6, lineHeight: 19, fontSize: 13 },
});

export default ForgotPasswordScreen;
