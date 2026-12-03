import { useSessionGuard } from '../../hooks/useSessionGuard';
import { useActionLock } from '../../hooks/useActionLock';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from '../../components/ThemedText';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as WebBrowser from 'expo-web-browser';
import { ChevronLeft, Coins, ShieldCheck, Smartphone, CreditCard, Gift } from 'lucide-react-native';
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

  return <SafeAreaView style={styles.container}>
    <View style={styles.header}>
      <TouchableOpacity accessibilityLabel="Back" onPress={() => navigation.goBack()}><ChevronLeft color={COLORS.text} size={28} /></TouchableOpacity>
      <Text style={styles.headerTitle}>Recharge</Text><View style={{ width: 28 }} />
    </View>
    <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={styles.card}>
        <Coins color="#FFFFFF" size={26} />
        <Text style={styles.label}>Available Credits</Text>
        {!wallet && !error ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.value}>{wallet?.totalCredits?.toLocaleString() || '—'}</Text>}
        {error ? <TouchableOpacity onPress={loadWallet}><Text style={styles.error}>{error} Tap to retry.</Text></TouchableOpacity> : null}
      </View>
      {!enabled ? <View style={styles.notice}>
        <Text style={styles.noticeTitle}>Recharge is not available yet</Text>
        <Text style={styles.noticeText}>Credit packages and secure payment verification are being prepared. No payment can be started from this version.</Text>
      </View> : <>
        {pending ? <View style={styles.pending}>
          <Text style={styles.pendingText}>Waiting for your {pending.item.label} payment.</Text>
          <TouchableOpacity accessibilityLabel="Check payment" style={styles.pendingButton} disabled={Boolean(busy)} onPress={() => confirm(pending.reference)}>
            {busy === pending.reference ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.pendingButtonText}>Check payment</Text>}
          </TouchableOpacity>
        </View> : null}
        {flashSale ? <FlashSaleBanner sale={flashSale} style={{ marginHorizontal: 16, marginTop: 14 }} /> : null}
        {firstRecharge ? <View style={styles.offer}>
          <Gift color={COLORS.primary} size={22} />
          <View style={{ flex: 1 }}>
            <Text style={styles.offerTitle}>First top-up bonus: +{firstRecharge.bonusPercent}%</Text>
            <Text style={styles.offerText}>Your first purchase adds {firstRecharge.bonusPercent}% extra bonus Credits, up to {Number(firstRecharge.maxBonusCredits).toLocaleString()}.</Text>
          </View>
        </View> : null}
        <Text style={styles.section}>CHOOSE A PACKAGE</Text>
        {packagesError ? <Text style={styles.noticeText}>Packages could not be loaded. Go back and open Recharge again.</Text>
          : !packages ? <ActivityIndicator style={{ marginTop: 20 }} color={COLORS.primary} />
          : <View style={styles.grid}>{packages.map((item) => <TouchableOpacity key={item.id} accessibilityLabel={`Buy ${item.label} for ${formatPrice(item.amountMinor, item.currency)}`} disabled={Boolean(busy)} onPress={() => buy(item)} style={[styles.package, busy && busy !== item.id && { opacity: 0.6 }]}>
            {item.bonusPercent ? <View style={styles.badge}><Text style={styles.badgeText}>+{item.bonusPercent}% extra</Text></View> : null}
            <Coins color={COLORS.primary} size={22} />
            <Text style={styles.packageCredits}>{Number(item.credits).toLocaleString()}</Text>
            <Text style={styles.packageLabel}>Credits</Text>
            <View style={styles.price}>{busy === item.id ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.priceText}>{formatPrice(item.amountMinor, item.currency)}</Text>}</View>
          </TouchableOpacity>)}</View>}
        <View style={styles.methods}>
          <View style={styles.method}><Smartphone color={COLORS.textSecondary} size={18} /><Text style={styles.methodText}>Mobile money</Text></View>
          <View style={styles.method}><CreditCard color={COLORS.textSecondary} size={18} /><Text style={styles.methodText}>Visa and Mastercard</Text></View>
          <View style={styles.method}><ShieldCheck color={COLORS.textSecondary} size={18} /><Text style={styles.methodText}>Secured by Paystack</Text></View>
        </View>
        <Text style={styles.fine}>Credits are added after your payment is confirmed. Credits are not cash and cannot be withdrawn.</Text>
      </>}
    </ScrollView>
  </SafeAreaView>;
};
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { height: 56, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 15 },
  headerTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  card: { backgroundColor: COLORS.primary, alignItems: 'center', padding: 24, marginHorizontal: 16, marginTop: 6, borderRadius: 20 },
  label: { color: '#FFFFFF', opacity: 0.9, fontSize: 14, marginTop: 8, fontWeight: '600' },
  value: { fontSize: 36, fontWeight: '800', marginTop: 4, color: '#FFFFFF' },
  error: { color: '#FFFFFF', marginTop: 8 },
  notice: { backgroundColor: COLORS.surface, marginHorizontal: 16, marginTop: 14, padding: 20, borderRadius: 16 },
  noticeTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  noticeText: { color: COLORS.textSecondary, lineHeight: 21, marginTop: 8, marginHorizontal: 16 },
  section: { fontSize: 12, fontWeight: '800', color: COLORS.textSecondary, letterSpacing: 0.6, marginHorizontal: 18, marginTop: 20, marginBottom: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12 },
  package: { width: '46%', marginHorizontal: '2%', marginBottom: 12, backgroundColor: COLORS.surface, borderRadius: 16, padding: 14, paddingTop: 30, alignItems: 'center', borderWidth: 1, borderColor: COLORS.divider },
  packageCredits: { fontSize: 24, fontWeight: '800', color: COLORS.text, marginTop: 6 },
  packageLabel: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '600' },
  price: { marginTop: 10, alignSelf: 'stretch', height: 38, borderRadius: 19, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
  priceText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
  offer: { marginHorizontal: 16, marginTop: 14, padding: 14, borderRadius: 16, backgroundColor: COLORS.primarySoft, borderWidth: 1, borderColor: COLORS.border, flexDirection: 'row', alignItems: 'center', gap: 12 },
  offerTitle: { color: COLORS.text, fontWeight: '800', fontSize: 15 },
  offerText: { color: COLORS.textSecondary, fontSize: 13, lineHeight: 18, marginTop: 2 },
  badge: { position: 'absolute', top: 7, alignSelf: 'center', backgroundColor: COLORS.surfaceAlt, borderRadius: 10, paddingHorizontal: 7, paddingVertical: 2 },
  badgeText: { color: COLORS.primary, fontSize: 11, fontWeight: '800' },
  pending: { marginHorizontal: 16, marginTop: 14, padding: 14, borderRadius: 16, backgroundColor: COLORS.warningBg, borderWidth: 1, borderColor: COLORS.border, flexDirection: 'row', alignItems: 'center', gap: 10 },
  pendingText: { flex: 1, color: COLORS.warningText, fontSize: 13, lineHeight: 18 },
  pendingButton: { height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: '#9A4A00', alignItems: 'center', justifyContent: 'center' },
  pendingButtonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  methods: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginHorizontal: 18, marginTop: 8 },
  method: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  methodText: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '600' },
  fine: { color: COLORS.textSecondary, fontSize: 12, lineHeight: 17, marginHorizontal: 18, marginTop: 14 },
});
export default RechargeHubScreen;
