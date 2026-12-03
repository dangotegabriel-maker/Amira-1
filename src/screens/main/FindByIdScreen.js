import React, { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { Text } from '../../components/ThemedText';
import { IdCard, Search } from 'lucide-react-native';
import { FadeIn, Field, Lead, Pressy, Row, Screen, Tag, UI } from '../../components/ui';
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

  return <KeyboardAvoidingView style={{ flex: 1, backgroundColor: UI.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <Screen>
      <Lead>{host ? 'Enter the Amira ID a member shared with you.' : 'Enter the Amira ID a Host shared with you.'}</Lead>
      <Field active icon={IdCard} accessibilityLabel="Amira ID" value={code} onChangeText={setCode} placeholder="AMR-123456" autoCapitalize="characters" autoCorrect={false} maxLength={12} returnKeyType="search" onSubmitEditing={search}
        style={{ paddingRight: 8 }}
        right={<Pressy accessibilityLabel="Search" style={[styles.button, (!code.trim() || busy) && { opacity: 0.6 }]} disabled={!code.trim() || busy} onPress={search}>
          {busy ? <ActivityIndicator color="white" /> : <Search color="white" size={18} />}
        </Pressy>} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {result ? <FadeIn><Row image={result.profilePic || null} name={result.username} title={result.username || 'Amira user'} sub={result.isHost ? 'Host' : 'Member'} accessibilityLabel={`Open ${result.username || 'profile'}`} onPress={open}
        right={<Tag label={result.isHost ? 'View profile' : 'Message'} />} /></FadeIn> : null}
      <Text style={styles.fine}>Your own Amira ID is on your Me page. Share it only with people you want to find you.</Text>
    </Screen>
  </KeyboardAvoidingView>;
};
const styles = StyleSheet.create({
  button: { width: 38, height: 38, borderRadius: 12, backgroundColor: UI.acc, alignItems: 'center', justifyContent: 'center' },
  error: { color: UI.ink, marginBottom: 10, lineHeight: 19 },
  fine: { color: UI.mute, fontSize: 11.5, lineHeight: 17, marginTop: 10, marginHorizontal: 2 },
});
export default FindByIdScreen;
