import { useSessionGuard } from '../../hooks/useSessionGuard';
import { useActionLock } from '../../hooks/useActionLock';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import { AppHeader, Button, Card, FadeIn, IconTile, Pressy, Screen, SectionLabel } from '../../components/ui';
import { Text } from '../../components/ThemedText';
import * as WebBrowser from 'expo-web-browser';
import { Coins, ShieldCheck, Smartphone, CreditCard, Gift } from 'lucide-react-native';
import { COLORS } from '../../theme/COLORS';
import { creditWalletService } from '../../services/creditWalletService';
import { paystackCheckoutEnabled } from '../../utils/paymentsConfig';
import { formatPrice } from '../../utils/formatPrice';
import FlashSaleBanner from '../../components/FlashSaleBanner';



const notPaidYet = (error) => /verif|not.*success|Provider did not/i.test(error?.message || '');

const RechargeHubScreen = ({ navigation }) => {
  const current = useSessionGuard();
  const runAction = useActionLock(current);
  const enabled = paystackCheckoutEnabled();
  const [wallet, setWallet] = useState(null);
  const [error, setError] = useState('');
  const [packages, setPackages] = useState(null);
  const [packagesError, setPackagesError] = useState(false);
  const [firstRecharge, setFirstRecharge] = useState(null);
  const [flashSale, setFlashSale] = useState(null);
  const [busy, setBusy] = useState('');
  const [pending, setPending] = useState(null);
  const [selected, setSelected] = useState(null);

  const loadWallet = useCallback(() => {
    setError('');
    creditWalletService.getWallet().then((value) => { if (current()) setWallet(value); }).catch(() => { if (current()) setError('Balance unavailable.'); });
  }, [current]);
  useEffect(() => { loadWallet(); }, [loadWallet]);
  useEffect(() => {
    if (!enabled || !creditWalletService.listPackages) return;
    setPackagesError(false);
    creditWalletService.listPackages().then((value) => {
      if (!current()) return;
      setPackages(Array.isArray(value?.packages) ? value.packages : []);
      setFirstRecharge(value?.firstRecharge?.eligible ? value.firstRecharge : null);
      setFlashSale(value?.flashSale?.endsAtMs > Date.now() ? value.flashSale : null);
    })
      .catch(() => { if (current()) setPackagesError(true); });
  }, [current, enabled]);

  const confirm = (reference) => runAction(`verify:${reference}`, async () => {
    setBusy(reference);
    try {
      const result = await creditWalletService.verifyRecharge(reference);
      if (!current()) return;
      setPending(null);
      const bonusNote = firstRecharge && !result.idempotent ? ' Your first top-up bonus will be added in a moment.' : '';
      setFirstRecharge(null);
      setWallet((value) => ({ ...(value || {}), totalCredits: result.totalCredits }));
      Alert.alert('Credits added', `${Number(result.creditedCredits).toLocaleString()} Credits are now in your wallet.${bonusNote}`);
    } catch (e) {
      if (!current()) return;
      Alert.alert(notPaidYet(e) ? 'Payment not finished' : 'Could not confirm payment', notPaidYet(e)
        ? 'We have not received this payment yet. If you paid, tap Check payment again in a moment.'
        : e?.message || 'Please try again.');
    } finally { if (current()) setBusy(''); }
  });

  const buy = (item) => runAction(`buy:${item.id}`, async () => {
    setBusy(item.id);
    try {
      const attempt = await creditWalletService.initializeRecharge(item.id);
      if (!current()) return;
      if (!attempt?.checkoutUrl) throw new Error('Payment checkout could not be started.');
      setPending({ reference: attempt.reference, item });
      await WebBrowser.openBrowserAsync(attempt.checkoutUrl);
      if (!current()) return;
      setBusy('');
      await confirm(attempt.reference);
    } catch (e) {
      if (current()) Alert.alert('Payment not started', e?.message || 'Please try again.');
    } finally { if (current()) setBusy(''); }
  });

  const chosen = packages?.find((item) => item.id === selected) || packages?.[0] || null;
  const payBar = enabled && chosen ? <>
    <Button title={`Pay ${formatPrice(chosen.amountMinor, chosen.currency)} · get ${Number(chosen.credits).toLocaleString()} Credits`} accessibilityLabel={`Buy ${chosen.label} for ${formatPrice(chosen.amountMinor, chosen.currency)}`}
      loading={busy === chosen.id} disabled={Boolean(busy)} onPress={() => buy(chosen)} />
    <View style={styles.secure}><ShieldCheck color={COLORS.textSecondary} size={14} /><Text style={styles.secureText}>Secured by Paystack</Text></View>
  </> : null;

  return <View style={styles.container}>
    <AppHeader title="Top up" onBack={() => navigation.goBack()} />
    <Screen footer={payBar}>
      <FadeIn style={styles.card}>
        <Text style={styles.label}>Available Credits</Text>
        <View style={styles.valueRow}><Coins color="#FFB547" size={24} />{!wallet && !error ? <ActivityIndicator color={COLORS.primary} /> : <Text style={styles.value}>{wallet?.totalCredits?.toLocaleString() || '—'}</Text>}</View>
        {error ? <Pressy onPress={loadWallet}><Text style={styles.error}>{error} Tap to retry.</Text></Pressy> : null}
      </FadeIn>
      {!enabled ? <Card style={{ marginTop: 14 }}>
        <Text style={styles.noticeTitle}>Recharge is not available yet</Text>
        <Text style={styles.noticeText}>Credit packages and secure payment verification are being prepared. No payment can be started from this version.</Text>
      </Card> : <>
        {pending ? <View style={styles.pending}>
          <Text style={styles.pendingText}>Waiting for your {pending.item.label} payment.</Text>
          <Button small variant="gold" title="Check payment" accessibilityLabel="Check payment" loading={busy === pending.reference} disabled={Boolean(busy)} onPress={() => confirm(pending.reference)} style={{ paddingHorizontal: 14 }} />
        </View> : null}
        {flashSale ? <FlashSaleBanner sale={flashSale} style={{ marginTop: 14 }} /> : null}
        {firstRecharge ? <View style={styles.offer}>
          <IconTile icon={Gift} size={38} />
          <View style={{ flex: 1 }}>
            <Text style={styles.offerTitle}>First top-up bonus: +{firstRecharge.bonusPercent}%</Text>
            <Text style={styles.offerText}>Your first purchase adds {firstRecharge.bonusPercent}% extra bonus Credits, up to {Number(firstRecharge.maxBonusCredits).toLocaleString()}.</Text>
          </View>
        </View> : null}
        <SectionLabel>Choose a package</SectionLabel>
        {packagesError ? <Text style={styles.noticeText}>Packages could not be loaded. Go back and open Recharge again.</Text>
          : !packages ? <ActivityIndicator style={{ marginTop: 20 }} color={COLORS.primary} />
          : <View style={styles.grid}>{packages.map((item, index) => { const on = chosen?.id === item.id; return <FadeIn key={item.id} index={index} style={styles.cell}><Pressy accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={`Select ${item.label}, ${formatPrice(item.amountMinor, item.currency)}`} disabled={Boolean(busy)} onPress={() => setSelected(item.id)} style={[styles.package, on && styles.packageOn]}>
            {item.bonusPercent ? <View style={styles.badge}><Text style={styles.badgeText}>+{item.bonusPercent}% extra</Text></View> : null}
            <Coins color="#FFB547" size={22} />
            <Text style={styles.packageCredits}>{Number(item.credits).toLocaleString()}</Text>
            <Text style={styles.packageLabel}>{formatPrice(item.amountMinor, item.currency)}</Text>
          </Pressy></FadeIn>; })}</View>}
        <View style={styles.methods}>
          <View style={styles.method}><Smartphone color={COLORS.text} size={16} /><Text style={styles.methodText}>Mobile money</Text></View>
          <View style={styles.method}><CreditCard color={COLORS.text} size={16} /><Text style={styles.methodText}>Visa and Mastercard</Text></View>
        </View>
        <Text style={styles.fine}>You pick mobile money or card on the secure Paystack page. Credits are added after your payment is confirmed. Credits are not cash and cannot be withdrawn.</Text>
      </>}
    </Screen>
  </View>;
};
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  card: { alignItems: 'center', padding: 18, borderRadius: 16, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  label: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '600' },
  valueRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  value: { fontSize: 30, fontWeight: '800', color: COLORS.text },
  error: { color: COLORS.primary, marginTop: 8 },
  noticeTitle: { fontSize: 17, fontWeight: '800', color: COLORS.text },
  noticeText: { color: COLORS.textSecondary, lineHeight: 20, marginTop: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  cell: { width: '33.333%', padding: 4 },
  package: { backgroundColor: COLORS.surface, borderRadius: 16, paddingTop: 22, paddingBottom: 12, alignItems: 'center', borderWidth: 2, borderColor: 'transparent' },
  packageOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  packageCredits: { fontSize: 19, fontWeight: '800', color: COLORS.text, marginTop: 6 },
  packageLabel: { fontSize: 12.5, color: COLORS.textSecondary, fontWeight: '600', marginTop: 2 },
  badge: { position: 'absolute', top: 0, right: 0, backgroundColor: COLORS.primary, borderTopRightRadius: 14, borderBottomLeftRadius: 10, paddingHorizontal: 7, paddingVertical: 2 },
  badgeText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '800' },
  offer: { marginTop: 14, padding: 14, borderRadius: 16, backgroundColor: COLORS.primarySoft, flexDirection: 'row', alignItems: 'center', gap: 12 },
  offerTitle: { color: COLORS.text, fontWeight: '800', fontSize: 14.5 },
  offerText: { color: COLORS.textSecondary, fontSize: 12.5, lineHeight: 18, marginTop: 2 },
  pending: { marginTop: 14, padding: 14, borderRadius: 16, backgroundColor: 'rgba(255,181,71,0.12)', flexDirection: 'row', alignItems: 'center', gap: 10 },
  pendingText: { flex: 1, color: '#FFB547', fontSize: 13, lineHeight: 18 },
  methods: { flexDirection: 'row', gap: 8, marginTop: 14 },
  method: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 44, borderRadius: 14, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  methodText: { color: COLORS.text, fontSize: 13, fontWeight: '600' },
  fine: { color: COLORS.textSecondary, fontSize: 12, lineHeight: 17, marginTop: 12 },
  secure: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 8 },
  secureText: { color: COLORS.textSecondary, fontSize: 12 },
});
export default RechargeHubScreen;
