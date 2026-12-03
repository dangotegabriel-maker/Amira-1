import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, Share, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text, TextInput } from '../../components/ThemedText';
import { Users, Share2 } from 'lucide-react-native';
import { COLORS } from '../../theme/COLORS';
import { useSessionGuard } from '../../hooks/useSessionGuard';
import { useActionLock } from '../../hooks/useActionLock';
import { referralService } from '../../services/referralService';

const InviteEarnScreen = () => {
  const current = useSessionGuard();
  const runAction = useActionLock(current);
  const [data, setData] = useState(null), [error, setError] = useState(false), [code, setCode] = useState(''), [saving, setSaving] = useState(false);
  const load = useCallback(() => {
    setError(false);
    referralService.summary().then((value) => { if (current()) setData(value); }).catch(() => { if (current()) setError(true); });
  }, [current]);
  useEffect(() => { load(); }, [load]);
  const share = () => data?.code && Share.share({ message: `Join me on Amira and meet new people on video. When you sign up, enter my Amira ID ${data.code} under Me → Invite & Earn.` }).catch(() => {});
  const apply = () => runAction('apply', async () => {
    setSaving(true);
    try { await referralService.apply(code); if (!current()) return; setCode(''); Alert.alert('Invite code added', 'Your friend gets their reward after your first Credit purchase.'); load(); }
    catch (e) { if (current()) Alert.alert('Code not added', e?.message || 'Please try again.'); }
    finally { if (current()) setSaving(false); }
  });
  if (error) return <View style={styles.center}><Text style={styles.body}>Invite & Earn could not be loaded.</Text><TouchableOpacity onPress={load}><Text style={styles.link}>Try again</Text></TouchableOpacity></View>;
  if (!data) return <View style={styles.center}><ActivityIndicator color={COLORS.primary} /></View>;
  return <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 20, alignItems: 'center', paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <View style={styles.icon}><Users color={COLORS.primary} size={38} /></View>
      <Text style={styles.title}>Invite & Earn</Text>
      <Text style={styles.body}>Invite friends to Amira. When a friend you invite buys Credits for the first time, you get {data.rewardCredits} bonus Credits.</Text>
      <View style={styles.card}>
        <Text style={styles.label}>YOUR INVITE CODE</Text>
        <Text style={styles.code}>{data.code || 'Not ready yet'}</Text>
        <TouchableOpacity accessibilityLabel="Share invite" disabled={!data.code} onPress={share} style={[styles.button, !data.code && { opacity: 0.5 }]}><Share2 color="#FFFFFF" size={18} /><Text style={styles.buttonText}>Share invite</Text></TouchableOpacity>
      </View>
      <View style={styles.stats}>
        <View style={styles.stat}><Text style={styles.statValue}>{data.invited}</Text><Text style={styles.statLabel}>Joined</Text></View>
        <View style={styles.stat}><Text style={styles.statValue}>{data.rewarded}</Text><Text style={styles.statLabel}>Bought Credits</Text></View>
        <View style={styles.stat}><Text style={styles.statValue}>{data.earnedCredits}</Text><Text style={styles.statLabel}>Credits earned</Text></View>
      </View>
      {data.canEnterCode ? <View style={styles.card}>
        <Text style={styles.label}>WERE YOU INVITED?</Text>
        <TextInput accessibilityLabel="Friend's Amira ID" style={styles.input} value={code} onChangeText={setCode} placeholder="AMR-123456" placeholderTextColor={COLORS.textSecondary} autoCapitalize="characters" />
        <TouchableOpacity accessibilityLabel="Add invite code" disabled={saving || !code.trim()} onPress={apply} style={[styles.button, (saving || !code.trim()) && { opacity: 0.5 }]}>{saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.buttonText}>Add code</Text>}</TouchableOpacity>
      </View> : data.enteredCode ? <Text style={styles.body}>You joined with invite code {data.enteredCode}.</Text> : null}
    </ScrollView>
  </KeyboardAvoidingView>;
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.background, padding: 24 },
  icon: { width: 76, height: 76, borderRadius: 38, backgroundColor: COLORS.primarySoft, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  title: { color: COLORS.text, fontSize: 26, fontWeight: '900', marginTop: 14 },
  body: { color: COLORS.textSecondary, fontSize: 15, lineHeight: 22, marginTop: 8, textAlign: 'center' },
  link: { color: COLORS.primary, fontWeight: '800', marginTop: 10 },
  card: { alignSelf: 'stretch', backgroundColor: COLORS.surface, borderRadius: 18, padding: 18, marginTop: 18 },
  label: { fontSize: 12, fontWeight: '800', color: COLORS.textSecondary, letterSpacing: 0.6 },
  code: { fontSize: 28, fontWeight: '900', color: COLORS.text, marginTop: 6, letterSpacing: 1 },
  button: { marginTop: 14, height: 48, borderRadius: 24, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  buttonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
  stats: { alignSelf: 'stretch', flexDirection: 'row', backgroundColor: COLORS.surface, borderRadius: 18, marginTop: 14, paddingVertical: 14 },
  stat: { flex: 1, alignItems: 'center' }, statValue: { fontSize: 20, fontWeight: '900', color: COLORS.text }, statLabel: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  input: { height: 48, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.background, paddingHorizontal: 14, fontSize: 16, color: COLORS.text, marginTop: 10 },
});

export default InviteEarnScreen;
