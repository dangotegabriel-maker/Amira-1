import {useIsFocused} from '@react-navigation/native';
import { useSessionGuard } from '../../hooks/useSessionGuard';
import { useActionLock } from '../../hooks/useActionLock';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text, TextInput } from '../../components/ThemedText';
import { COLORS } from '../../theme/COLORS';
import { useUser } from '../../context/UserContext';
import { isApprovedHost } from '../../models/userModel';
import { hostEarningsService } from '../../services/hostEarningsService';
import { hostPayoutService } from '../../services/hostPayoutService';
import { formatPrice } from '../../utils/formatPrice';

const STATUS = { requested: 'Waiting to be paid', paid: 'Paid', rejected: 'Rejected', cancelled: 'Cancelled' };

const HostEarningsScreen = () => {
  const { user } = useUser();
  const focused=useIsFocused();
  const current = useSessionGuard('',focused);
  const runAction = useActionLock(current);
  const approvedHost = isApprovedHost(user);
  const [earnings, setEarnings] = useState(null), [error, setError] = useState(false), [retry, setRetry] = useState(0);
  const [terms, setTerms] = useState(null), [payouts, setPayouts] = useState([]);
  const [credits, setCredits] = useState(''), [network, setNetwork] = useState(''), [number, setNumber] = useState(''), [accountName, setAccountName] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setEarnings(null); setError(false);
    if (!approvedHost || !focused || !current()) return undefined;
    let active = true;
    const fail = () => { if (active && current()) { setEarnings(null); setError(true); } };
    let stop = () => {};
    try { stop = hostEarningsService.subscribe((value) => { if (active && current()) { setEarnings(value); setError(false); } }, fail); }
    catch (_) { fail(); }
    return () => { active = false; stop(); };
  }, [user?.uid, approvedHost, retry, current]);
  const loadPayouts = useCallback(() => {
    if (!approvedHost || !current()) return;
    hostPayoutService.terms().then((value) => { if (current()) setTerms(value); }).catch(() => {});
    hostPayoutService.list().then((value) => { if (current()) setPayouts(Array.isArray(value?.payouts) ? value.payouts : []); }).catch(() => {});
  }, [approvedHost, current]);
  useEffect(() => { if (focused) loadPayouts(); }, [focused, loadPayouts]);
  if (!approvedHost) return null;

  const open = payouts.find((item) => item.status === 'requested');
  const amount = Number.parseInt(credits, 10);
  const cash = terms && Number.isSafeInteger(amount) && amount > 0 ? formatPrice(amount * terms.pesewasPerCredit, terms.currency) : null;
  const submit = () => runAction('request', async () => {
    setBusy(true);
    try {
      const result = await hostPayoutService.request(amount, { network, number, accountName });
      if (!current()) return;
      setCredits('');
      Alert.alert('Cash-out requested', `We'll send ${formatPrice(result.amountMinor, result.currency)} to your ${result.network} number ending ${result.numberLast4}.`);
      loadPayouts();
    } catch (e) { if (current()) Alert.alert('Cash-out not requested', e?.message || 'Please try again.'); }
    finally { if (current()) setBusy(false); }
  });
  const cancel = (item) => runAction(`cancel:${item.id}`, async () => {
    try { await hostPayoutService.cancel(item.id); if (current()) loadPayouts(); }
    catch (e) { if (current()) Alert.alert('Not cancelled', e?.message || 'Please try again.'); }
  });

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <View style={styles.card}>
        <Text style={styles.label}>Pending Earnings</Text>
        {error ? <><Text style={styles.note}>Unable to load earnings.</Text><TouchableOpacity onPress={() => setRetry((value) => value + 1)}><Text style={styles.note}>Try again</Text></TouchableOpacity></>
          : earnings ? <Text style={styles.value}>{earnings.pendingCreditsEquivalent.toLocaleString()} credit equivalent</Text>
            : <ActivityIndicator accessibilityLabel="Loading earnings" color={COLORS.primary} /> }
        {terms && earnings ? <Text style={styles.note}>About {formatPrice(Math.floor(earnings.pendingCreditsEquivalent) * terms.pesewasPerCredit, terms.currency)} at the current cash-out rate.</Text> : null}
      </View>
      {terms ? open ? <View style={styles.card}>
        <Text style={styles.section}>CASH-OUT IN PROGRESS</Text>
        <Text style={styles.big}>{formatPrice(open.amountMinor, open.currency)}</Text>
        <Text style={styles.note}>To {open.network} ending {open.numberLast4}. We pay requests by mobile money, usually within 2 working days.</Text>
        <TouchableOpacity accessibilityLabel="Cancel cash-out" onPress={() => cancel(open)}><Text style={styles.link}>Cancel request</Text></TouchableOpacity>
      </View> : <View style={styles.card}>
        <Text style={styles.section}>CASH OUT TO MOBILE MONEY</Text>
        <Text style={styles.fieldLabel}>Credits to cash out (minimum {terms.minimumCredits})</Text>
        <TextInput accessibilityLabel="Credits to cash out" style={styles.input} keyboardType="number-pad" value={credits} onChangeText={(value) => setCredits(value.replace(/\D/g, ''))} />
        {cash ? <Text style={styles.cash}>You receive {cash}</Text> : null}
        <Text style={styles.fieldLabel}>Network</Text>
        <View style={styles.networks}>{terms.networks.map((item) => <TouchableOpacity key={item} accessibilityRole="radio" accessibilityState={{ selected: network === item }} onPress={() => setNetwork(item)} style={[styles.chip, network === item && styles.chipOn]}><Text style={[styles.chipText, network === item && styles.chipTextOn]}>{item}</Text></TouchableOpacity>)}</View>
        <Text style={styles.fieldLabel}>Mobile money number</Text>
        <TextInput accessibilityLabel="Mobile money number" style={styles.input} keyboardType="phone-pad" value={number} onChangeText={setNumber} placeholder="024 123 4567" placeholderTextColor={COLORS.textSecondary} />
        <Text style={styles.fieldLabel}>Name on the account</Text>
        <TextInput accessibilityLabel="Name on the account" style={styles.input} value={accountName} onChangeText={setAccountName} />
        <TouchableOpacity accessibilityLabel="Request cash-out" disabled={busy} onPress={submit} style={[styles.button, busy && { opacity: 0.6 }]}>{busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.buttonText}>Request cash-out</Text>}</TouchableOpacity>
      </View> : null}
      {payouts.filter((item) => item.status !== 'requested').length ? <View style={styles.card}>
        <Text style={styles.section}>HISTORY</Text>
        {payouts.filter((item) => item.status !== 'requested').map((item) => <View key={item.id} style={styles.row}><Text style={styles.rowText}>{formatPrice(item.amountMinor, item.currency)} · {item.network}</Text><Text style={[styles.rowStatus, item.status === 'paid' && { color: COLORS.onlineText }]}>{STATUS[item.status] || item.status}</Text></View>)}
      </View> : null}
    </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  title: { color: COLORS.text, fontSize: 28, fontWeight: '900', marginBottom: 16 },
  card: { backgroundColor: COLORS.surface, borderRadius: 20, padding: 20, marginBottom: 14 },
  label: { color: COLORS.textSecondary, fontSize: 15 },
  value: { color: COLORS.text, fontSize: 30, fontWeight: '900', marginTop: 8 },
  note: { color: COLORS.textSecondary, marginTop: 10, lineHeight: 20 },
  section: { fontSize: 12, fontWeight: '800', color: COLORS.textSecondary, letterSpacing: 0.6, marginBottom: 8 },
  big: { fontSize: 26, fontWeight: '900', color: COLORS.text },
  link: { color: COLORS.primary, fontWeight: '800', marginTop: 12 },
  fieldLabel: { color: COLORS.text, fontWeight: '700', marginTop: 10, marginBottom: 6 },
  input: { height: 48, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.background, paddingHorizontal: 14, fontSize: 16, color: COLORS.text },
  cash: { color: COLORS.onlineText, fontWeight: '800', marginTop: 6 },
  networks: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: { paddingHorizontal: 14, height: 36, borderRadius: 18, borderWidth: 1, borderColor: COLORS.border, justifyContent: 'center' },
  chipOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontWeight: '700', color: COLORS.text }, chipTextOn: { color: '#FFFFFF' },
  button: { marginTop: 16, height: 50, borderRadius: 25, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 16 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: COLORS.divider },
  rowText: { color: COLORS.text, fontWeight: '600' }, rowStatus: { color: COLORS.textSecondary, fontWeight: '700' },
});

export default HostEarningsScreen;
