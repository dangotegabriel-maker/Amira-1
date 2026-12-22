import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View } from 'react-native';
import { Check, Coins } from 'lucide-react-native';
import { Text } from '../../components/ThemedText';
import { Button, Pressy } from '../../components/ui';
import { useUser } from '../../context/UserContext';
import { useSessionGuard } from '../../hooks/useSessionGuard';
import { hostConnectService } from '../../services/hostConnectService';
import { isApprovedHost } from '../../models/userModel';
import { COLORS } from '../../theme/COLORS';
const { CALL_RATE_OPTIONS } = require('../../../shared/callRates');

// Hosts choose what members pay per minute for a video call with them.
// A new rate applies from the next call; calls already running keep theirs.
const HostCallRateScreen = () => {
  const { user, refreshUser } = useUser();
  const current = useSessionGuard('', true);
  const [state, setState] = useState({ loading: true, rate: null, options: CALL_RATE_OPTIONS });
  const [picked, setPicked] = useState(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let active = true;
    hostConnectService.callRate().then((value) => {
      if (!active || !current()) return;
      const options = Array.isArray(value?.options) && value.options.length ? value.options : CALL_RATE_OPTIONS;
      setState({ loading: false, rate: value?.ratePerMinute ?? null, options, locked: Array.isArray(value?.locked) ? value.locked : [], range: value?.range || null, rank: value?.rank || null, level: value?.level || null }); setPicked(value?.ratePerMinute ?? null);
    }).catch(() => { if (active && current()) { const rate = user?.hostProfile?.videoRateCredits ?? null; setState({ loading: false, rate, options: [], locked: [], error: true }); setPicked(rate); } });
    return () => { active = false; };
  }, [current]);

  if (!isApprovedHost(user)) return <View style={styles.center}><Text style={styles.empty}>Your call rate opens once you're a verified Host.</Text></View>;
  const save = async () => {
    if (!picked || picked === state.rate || saving) return;
    setSaving(true);
    try { const result = await hostConnectService.setCallRate(picked); if (!current()) return; setState((prev) => ({ ...prev, rate: result?.ratePerMinute ?? picked })); refreshUser?.(); Alert.alert('Call rate saved', `Members now pay ${picked.toLocaleString()} Credits per minute to video call you. Calls already running keep their rate.`); }
    catch (error) { if (current()) Alert.alert('Rate not saved', error?.message || 'Please try again.'); }
    finally { if (current()) setSaving(false); }
  };
  return <ScrollView style={styles.root} contentContainerStyle={styles.content}>
    <Text style={styles.lead}>Choose what members pay per minute to video call you. You can change it any time; it applies from your next call.</Text>
    {state.range ? <Text style={styles.rankNote}>Level {state.level} · {state.rank} rank: you can charge {state.range.min.toLocaleString()} to {state.range.max.toLocaleString()} Credits a minute. Level up to unlock higher rates.</Text> : null}
    {state.error ? <Text style={styles.rankNote}>Rates could not load. Go back and try again.</Text> : null}
    {state.loading ? <ActivityIndicator color={COLORS.primary} style={{ marginVertical: 40 }} /> : <View style={styles.grid}>
      {state.options.map((rate) => { const on = picked === rate; return <Pressy key={rate} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${rate} Credits per minute${rate === state.rate ? ', current rate' : ''}`} outerStyle={styles.cell} style={[styles.option, on && styles.optionOn]} onPress={() => setPicked(rate)}>
        <View style={styles.priceRow}><Coins size={14} color={COLORS.secondary} /><Text style={styles.price}>{rate.toLocaleString()}</Text></View>
        <Text style={styles.per}>per minute</Text>
        {rate === state.rate ? <View style={styles.badge}><Check size={10} color="#FFFFFF" /><Text style={styles.badgeText}>Current</Text></View> : null}
      </Pressy>; })}
      {(state.locked || []).map((item) => <View key={item.rate} accessibilityLabel={`${item.rate} Credits per minute, unlocks at Level ${item.level}`} style={styles.cell}><View style={[styles.option, styles.optionLocked]}>
        <View style={styles.priceRow}><Coins size={14} color={COLORS.textSecondary} /><Text style={[styles.price, { color: COLORS.textSecondary }]}>{item.rate.toLocaleString()}</Text></View>
        <Text style={styles.per}>🔒 Level {item.level}</Text>
      </View></View>)}
    </View>}
    <Button title={saving ? 'Saving…' : picked && picked !== state.rate ? `Save ${picked.toLocaleString()} per minute` : 'Pick a new rate'} disabled={!picked || picked === state.rate || saving} onPress={save} />
  </ScrollView>;
};
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background }, content: { padding: 20, gap: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: COLORS.background }, empty: { color: COLORS.textSecondary, textAlign: 'center', fontSize: 15 },
  lead: { color: COLORS.textSecondary, fontSize: 14, lineHeight: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5 }, cell: { width: '50%', padding: 5 },
  option: { backgroundColor: COLORS.surface, borderRadius: 16, paddingVertical: 16, alignItems: 'center', borderWidth: 1.5, borderColor: 'transparent' },
  optionLocked: { opacity: 0.55 }, rankNote: { color: COLORS.secondary, fontSize: 13.5, lineHeight: 19, fontWeight: '700' },
  optionOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 5 }, price: { color: COLORS.text, fontSize: 18, fontWeight: '800' }, per: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },
  badge: { position: 'absolute', top: 6, right: 6, flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: COLORS.primary, borderRadius: 8, paddingHorizontal: 5, paddingVertical: 1 }, badgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },
});
export default HostCallRateScreen;
