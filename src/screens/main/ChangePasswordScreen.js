import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { KeyRound } from 'lucide-react-native';
import { Text } from '../../components/ThemedText';
import { Button, Card, EmptyState, Field, Screen } from '../../components/ui';
import { useUser } from '../../context/UserContext';
import { useSessionGuard } from '../../hooks/useSessionGuard';
import { authService } from '../../services/firebaseService';
import { COLORS } from '../../theme/COLORS';

const friendly = (error) => {
  const code = error?.code || '';
  if (code.includes('wrong-password') || code.includes('invalid-credential') || code.includes('invalid-login')) return 'Your current password is not correct.';
  if (code.includes('too-many-requests')) return 'Too many attempts. Wait a few minutes and try again.';
  if (code.includes('weak-password')) return 'Choose a stronger password.';
  if (code.includes('network')) return 'No connection. Check your internet and try again.';
  return error?.message || 'Please try again.';
};

const ChangePasswordScreen = ({ navigation }) => {
  const { user } = useUser();
  const current = useSessionGuard();
  const [currentPassword, setCurrentPassword] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [saving, setSaving] = useState(false);
  const allowed = authService.canChangePassword();
  const save = async () => {
    if (saving) return;
    if (next !== repeat) { Alert.alert('Passwords do not match', 'Type the same new password twice.'); return; }
    setSaving(true);
    try {
      await authService.changePassword(currentPassword, next);
      if (!current()) return;
      Alert.alert('Password changed', 'Use your new password next time you log in.');
      navigation.goBack();
    } catch (error) { if (current()) Alert.alert('Password not changed', friendly(error)); }
    finally { if (current()) setSaving(false); }
  };
  if (!allowed) return <Screen><EmptyState icon={KeyRound} title="No password on this account" sub="You sign in with Google, so there is no Amira password to change." /></Screen>;
  return <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
    <Screen footer={<Button title="Save new password" accessibilityLabel="Save new password" loading={saving} onPress={save} />}>
      {user?.accountId ? <Card style={{ marginBottom: 6 }}><Text style={styles.label}>Account ID</Text><Text style={styles.value}>{user.accountId}</Text><Text style={styles.detail}>Log in with this Account ID and your password.</Text></Card> : null}
      <Field label="Current password" accessibilityLabel="Current password" secureTextEntry value={currentPassword} onChangeText={setCurrentPassword} autoCapitalize="none" />
      <Field label="New password" accessibilityLabel="New password" secureTextEntry value={next} onChangeText={setNext} autoCapitalize="none" />
      <Field label="Repeat new password" accessibilityLabel="Repeat new password" secureTextEntry value={repeat} onChangeText={setRepeat} autoCapitalize="none" />
      <Text style={styles.detail}>At least 8 characters.</Text>
    </Screen>
  </KeyboardAvoidingView>;
};
const styles = StyleSheet.create({
  label: { fontSize: 12.5, fontWeight: '600', color: COLORS.textSecondary },
  value: { fontSize: 20, fontWeight: '800', color: COLORS.text, marginTop: 2 },
  detail: { color: COLORS.textSecondary, fontSize: 12.5, marginTop: 8, lineHeight: 18 },
});
export default ChangePasswordScreen;
