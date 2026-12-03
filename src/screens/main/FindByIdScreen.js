import React, { useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text, TextInput } from '../../components/ThemedText';
import { Search, UserRound } from 'lucide-react-native';
import { COLORS } from '../../theme/COLORS';
import { useSessionGuard } from '../../hooks/useSessionGuard';
import { useUser } from '../../context/UserContext';
import { isApprovedHost } from '../../models/userModel';
import { publicIdentityService } from '../../services/publicIdentityService';

// Look someone up by the Amira ID they shared with you.
const FindByIdScreen = ({ navigation }) => {
  const current = useSessionGuard();
  const { user } = useUser();
  const host = isApprovedHost(user);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const search = async () => {
    if (busy || !code.trim()) return;
    setBusy(true); setError(''); setResult(null);
    try {
      const value = await publicIdentityService.findByAmiraId(code.trim());
      if (current()) setResult(value.person);
    } catch (e) {
      if (current()) setError(e?.message || 'Search is unavailable. Please try again.');
    } finally { if (current()) setBusy(false); }
  };
  const open = () => result.isHost
    ? navigation.navigate('UserProfile', { userId: result.uid })
    : navigation.navigate('ChatDetail', { userId: result.uid, name: result.username });

  return <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <Text style={styles.lead}>{host ? 'Enter the Amira ID a member shared with you.' : 'Enter the Amira ID a Host shared with you.'}</Text>
    <View style={styles.searchRow}>
      <TextInput accessibilityLabel="Amira ID" style={styles.input} value={code} onChangeText={setCode} placeholder="AMR-123456"
        autoCapitalize="characters" autoCorrect={false} maxLength={12} returnKeyType="search" onSubmitEditing={search} />
      <TouchableOpacity accessibilityLabel="Search" style={[styles.button, (!code.trim() || busy) && { opacity: 0.6 }]} disabled={!code.trim() || busy} onPress={search}>
        {busy ? <ActivityIndicator color="white" /> : <Search color="white" size={20} />}
      </TouchableOpacity>
    </View>
    {error ? <Text style={styles.error}>{error}</Text> : null}
    {result ? <TouchableOpacity style={styles.card} accessibilityLabel={`Open ${result.username || 'profile'}`} onPress={open}>
      {result.profilePic ? <Image source={{ uri: result.profilePic }} style={styles.avatar} /> : <View style={[styles.avatar, styles.avatarEmpty]}><UserRound color={COLORS.primary} /></View>}
      <View style={{ flex: 1 }}>
        <Text style={styles.name}>{result.username || 'Amira user'}</Text>
        <Text style={styles.meta}>{result.isHost ? 'Host' : 'Member'}</Text>
      </View>
      <Text style={styles.action}>{result.isHost ? 'View profile' : 'Message'}</Text>
    </TouchableOpacity> : null}
    <Text style={styles.fine}>Your own Amira ID is on your Me page. Share it only with people you want to find you.</Text>
  </KeyboardAvoidingView>;
};
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background, padding: 18 },
  lead: { color: COLORS.textSecondary, fontSize: 14, lineHeight: 20, marginBottom: 12 },
  searchRow: { flexDirection: 'row', gap: 10 },
  input: { flex: 1, height: 50, borderRadius: 14, backgroundColor: COLORS.surface, paddingHorizontal: 16, fontSize: 17, fontWeight: '700', color: COLORS.text, letterSpacing: 1, borderWidth: 1, borderColor: COLORS.divider },
  button: { width: 50, height: 50, borderRadius: 14, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
  error: { color: COLORS.text, marginTop: 12, lineHeight: 19 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: COLORS.surface, borderRadius: 16, padding: 14, marginTop: 18 },
  avatar: { width: 52, height: 52, borderRadius: 26 },
  avatarEmpty: { backgroundColor: COLORS.primarySoft, alignItems: 'center', justifyContent: 'center' },
  name: { color: COLORS.text, fontWeight: '800', fontSize: 16 },
  meta: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },
  action: { color: COLORS.primary, fontWeight: '800' },
  fine: { color: COLORS.textSecondary, fontSize: 12, lineHeight: 17, marginTop: 22 },
});
export default FindByIdScreen;
