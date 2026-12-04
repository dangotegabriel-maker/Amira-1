import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Share, StyleSheet, View } from 'react-native';
import { Button, Card, EmptyState, FadeIn, Field, IconTile, Screen, SectionLabel, Stats } from '../../components/ui';
import { Text } from '../../components/ThemedText';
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
  if (error) return <View style={styles.center}><EmptyState icon={Users} title="Invite & Earn could not be loaded." action={<Button variant="ghost" title="Try again" onPress={load} />} /></View>;
  if (!data) return <View style={styles.center}><ActivityIndicator color={COLORS.primary} /></View>;
  return <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
    <Screen>
      <FadeIn><Card style={styles.hero}>
        <IconTile icon={Users} size={60} radius={18} />
        <Text style={styles.title}>Get {data.rewardCredits} Credits per friend</Text>
        <Text style={styles.body}>Invite friends to Amira. When a friend you invite buys Credits for the first time, you get {data.rewardCredits} bonus Credits.</Text>
        <View style={styles.codeBox}><Text style={styles.code}>{data.code || 'Not ready yet'}</Text></View>
        <Button title="Share invite" icon={Share2} accessibilityLabel="Share invite" disabled={!data.code} onPress={share} style={{ alignSelf: 'stretch', marginTop: 12 }} />
      </Card></FadeIn>
      <FadeIn index={1}><Stats style={{ marginTop: 12 }} items={[{ label: 'Joined', value: String(data.invited) }, { label: 'Bought Credits', value: String(data.rewarded) }, { label: 'Credits earned', value: String(data.earnedCredits) }]} /></FadeIn>
      {data.canEnterCode ? <FadeIn index={2}>
        <SectionLabel>Were you invited?</SectionLabel>
        <Field accessibilityLabel="Friend's Amira ID" value={code} onChangeText={setCode} placeholder="Enter a friend's code, like AMR-123456" autoCapitalize="characters" />
        <Button title="Add code" accessibilityLabel="Add invite code" loading={saving} disabled={!code.trim()} onPress={apply} style={{ marginTop: 10 }} />
      </FadeIn> : data.enteredCode ? <Text style={[styles.body, { marginTop: 16 }]}>You joined with invite code {data.enteredCode}.</Text> : null}
    </Screen>
  </KeyboardAvoidingView>;
};

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.background, padding: 24 },
  hero: { alignItems: 'center', padding: 22 },
  title: { color: COLORS.text, fontSize: 17, fontWeight: '800', marginTop: 12, textAlign: 'center' },
  body: { color: COLORS.textSecondary, fontSize: 13.5, lineHeight: 19, marginTop: 6, textAlign: 'center' },
  codeBox: { alignSelf: 'stretch', marginTop: 14, height: 54, borderRadius: 14, backgroundColor: COLORS.background, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center' },
  code: { fontSize: 22, fontWeight: '800', color: COLORS.text, letterSpacing: 1 },
});

export default InviteEarnScreen;
