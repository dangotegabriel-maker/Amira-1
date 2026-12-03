import React, { useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text, TextInput } from '../../components/ThemedText';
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
  if (!allowed) return <View style={styles.container}><View style={styles.card}><Text style={styles.title}>No password on this account</Text><Text style={styles.detail}>You sign in with Google, so there is no Amira password to change.</Text></View></View>;
  return <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      {user?.accountId ? <View style={styles.card}><Text style={styles.label}>ACCOUNT ID</Text><Text style={styles.value}>{user.accountId}</Text><Text style={styles.detail}>Log in with this Account ID and your password.</Text></View> : null}
      <View style={styles.card}>
        <Text style={styles.label}>CURRENT PASSWORD</Text>
        <TextInput accessibilityLabel="Current password" style={styles.input} secureTextEntry value={currentPassword} onChangeText={setCurrentPassword} autoCapitalize="none" />
        <Text style={styles.label}>NEW PASSWORD</Text>
        <TextInput accessibilityLabel="New password" style={styles.input} secureTextEntry value={next} onChangeText={setNext} autoCapitalize="none" />
        <Text style={styles.label}>REPEAT NEW PASSWORD</Text>
        <TextInput accessibilityLabel="Repeat new password" style={styles.input} secureTextEntry value={repeat} onChangeText={setRepeat} autoCapitalize="none" />
        <Text style={styles.detail}>At least 8 characters.</Text>
      </View>
      <TouchableOpacity accessibilityLabel="Save new password" style={[styles.button, saving && { opacity: 0.6 }]} disabled={saving} onPress={save}>
        {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.buttonText}>Save new password</Text>}
      </TouchableOpacity>
    </ScrollView>
  </KeyboardAvoidingView>;
};
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  card: { backgroundColor: COLORS.surface, margin: 16, marginBottom: 0, padding: 16, borderRadius: 16 },
  title: { fontSize: 17, fontWeight: '800', color: COLORS.text },
  label: { fontSize: 12, fontWeight: '800', color: COLORS.textSecondary, letterSpacing: 0.5, marginTop: 6, marginBottom: 6 },
  value: { fontSize: 20, fontWeight: '800', color: COLORS.text },
  detail: { color: COLORS.textSecondary, fontSize: 13, marginTop: 6, lineHeight: 18 },
  input: { height: 48, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.background, paddingHorizontal: 14, fontSize: 16, color: COLORS.text, marginBottom: 8 },
  button: { margin: 16, height: 52, borderRadius: 26, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 16 },
});
export default ChangePasswordScreen;
