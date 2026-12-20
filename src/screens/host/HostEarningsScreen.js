import {useIsFocused} from '@react-navigation/native';
import { useSessionGuard } from '../../hooks/useSessionGuard';
import { useActionLock } from '../../hooks/useActionLock';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { Banknote } from 'lucide-react-native';
import { Text } from '../../components/ThemedText';
import { Button, Card, FadeIn, Field, FieldLabel, Gradient, Pill, Pills, Pressy, Row, Screen, SectionLabel } from '../../components/ui';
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
  const cash = terms && Number.isSafeInteger(amount) && amount > 0 ? formatPrice(Math.floor(amount / terms.creditsPerPesewa), terms.currency) : null;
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

  const history = payouts.filter((item) => item.status !== 'requested');
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
    <Screen>
      <FadeIn style={styles.balance}>
        <Gradient colors={['#15803D', '#22C55E']} radius={16} style={StyleSheet.absoluteFill} />
        <Text style={styles.label}>Pending Earnings</Text>
        {error ? <><Text style={styles.noteLight}>Unable to load earnings.</Text><Pressy onPress={() => setRetry((value) => value + 1)}><Text style={styles.retry}>Try again</Text></Pressy></>
          : earnings ? <Text style={styles.value}>{earnings.pendingCreditsEquivalent.toLocaleString()} credit equivalent</Text>
            : <ActivityIndicator accessibilityLabel="Loading earnings" color="#FFFFFF" /> }
        {terms && earnings ? <Text style={styles.noteLight}>About {formatPrice(Math.floor(earnings.pendingCreditsEquivalent / terms.creditsPerPesewa), terms.currency)} at the current cash-out rate.</Text> : null}
      </FadeIn>
      {terms ? open ? <FadeIn index={1}><Card style={{ marginTop: 14 }}>
        <Text style={styles.section}>CASH-OUT IN PROGRESS</Text>
        <Text style={styles.big}>{formatPrice(open.amountMinor, open.currency)}</Text>
        <Text style={styles.note}>To {open.network} ending {open.numberLast4}. We pay requests by mobile money, usually within 2 working days.</Text>
        <Button small variant="ghost" title="Cancel request" accessibilityLabel="Cancel cash-out" onPress={() => cancel(open)} style={{ marginTop: 12 }} />
      </Card></FadeIn> : <FadeIn index={1}>
        <SectionLabel>Cash out to mobile money</SectionLabel>
        <Field label={`Credits to cash out (minimum ${terms.minimumCredits})`} accessibilityLabel="Credits to cash out" keyboardType="number-pad" value={credits} onChangeText={(value) => setCredits(value.replace(/\D/g, ''))} />
        {cash ? <Text style={styles.cash}>You receive {cash}</Text> : null}
        <FieldLabel>Network</FieldLabel>
        <Pills>{terms.networks.map((item) => <Pill key={item} role="radio" label={item} active={network === item} onPress={() => setNetwork(item)} />)}</Pills>
        <Field label="Mobile money number" accessibilityLabel="Mobile money number" keyboardType="phone-pad" value={number} onChangeText={setNumber} placeholder="024 123 4567" />
        <Field label="Name on the account" accessibilityLabel="Name on the account" value={accountName} onChangeText={setAccountName} />
        <Button title="Request cash-out" accessibilityLabel="Request cash-out" loading={busy} onPress={submit} style={{ marginTop: 16 }} />
      </FadeIn> : null}
      {history.length ? <View>
        <SectionLabel>History</SectionLabel>
        {history.map((item, index) => <FadeIn key={item.id} index={index}><Row icon={Banknote} title={`${formatPrice(item.amountMinor, item.currency)} · ${item.network}`} right={<Text style={[styles.rowStatus, item.status === 'paid' && { color: '#4ADE80' }]}>{STATUS[item.status] || item.status}</Text>} /></FadeIn>)}
      </View> : null}
    </Screen>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  balance: { borderRadius: 16, padding: 20, overflow: 'hidden' },
  label: { color: '#DCFCE7', fontSize: 13, fontWeight: '600' },
  value: { color: '#FFFFFF', fontSize: 26, fontWeight: '800', marginTop: 6 },
  noteLight: { color: '#DCFCE7', marginTop: 8, lineHeight: 19, fontSize: 13 },
  retry: { color: '#FFFFFF', fontWeight: '800', marginTop: 8 },
  note: { color: COLORS.textSecondary, marginTop: 8, lineHeight: 19, fontSize: 13 },
  section: { fontSize: 11.5, fontWeight: '800', color: COLORS.textSecondary, letterSpacing: 0.8, marginBottom: 6 },
  big: { fontSize: 24, fontWeight: '800', color: COLORS.text },
  cash: { color: '#4ADE80', fontWeight: '700', marginTop: 6 },
  rowStatus: { color: COLORS.textSecondary, fontWeight: '700', fontSize: 13 },
});

export default HostEarningsScreen;
