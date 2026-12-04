import {useSessionGuard} from '../../hooks/useSessionGuard';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { Button, ChipBar, EmptyState, FadeIn, Gradient, Row } from '../../components/ui';
import { Text } from '../../components/ThemedText';
import { Coins, Crown, Gift, MessageCircle, Undo2, Video, Wallet as WalletIcon } from 'lucide-react-native';
import { COLORS } from '../../theme/COLORS';
import { creditWalletService } from '../../services/creditWalletService';
import { formatPrice } from '../../utils/formatPrice';

export const WALLET_FILTERS = ['All', 'Purchases', 'Spent', 'Bonus'];
const ENTRY_LABELS = {
  recharge: 'Credits purchased', recharge_reversal: 'Purchase reversed', bonus_grant: 'Bonus Credits', consumer_task_reward: 'Task reward',
  video_call_increment: 'Video call', gift_send: 'Gift sent', gift: 'Gift sent', message_access_unlock: 'Chat unlocked', message_access_refund: 'Chat refund',
};
const ENTRY_ICONS = { video_call_increment: Video, gift_send: Gift, gift: Gift, bonus_grant: Gift, consumer_task_reward: Gift, message_access_unlock: MessageCircle, message_access_refund: Undo2, recharge_reversal: Undo2 };
const PURCHASE_STATUS = { pending: 'Waiting for payment', succeeded: 'Paid', failed: 'Not completed', reversed: 'Reversed' };
const dateText = (ms) => ms ? new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const inFilter = (entry, filter) => filter === 'All' ? true
  : filter === 'Spent' ? entry.direction === 'debit'
  : filter === 'Bonus' ? entry.direction === 'credit' && entry.type !== 'recharge' : true;

const WalletScreen = ({ navigation }) => {
  const current = useSessionGuard();
  const [wallet, setWallet] = useState(null);
  const [entries, setEntries] = useState([]);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('All');
  const [purchases, setPurchases] = useState(null);
  const [purchasesError, setPurchasesError] = useState(false);
  const load = useCallback(async () => {
    setError('');
    try {
      const [next, history] = await Promise.all([creditWalletService.getWallet(), creditWalletService.listHistory()]);
      if (!current()) return;
      setWallet(next); setEntries(history.entries || []);
    } catch (_) { if (current()) setError('Wallet information is unavailable.'); }
  }, [current]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (filter !== 'Purchases' || purchases || !creditWalletService.listPurchases) return;
    setPurchasesError(false);
    creditWalletService.listPurchases().then((value) => { if (current()) setPurchases(value?.purchases || []); }).catch(() => { if (current()) setPurchasesError(true); });
  }, [filter, purchases, current]);
  const shown = useMemo(() => entries.filter((entry) => inFilter(entry, filter)), [entries, filter]);

  if (!wallet && !error) return <View style={styles.center}><ActivityIndicator color={COLORS.primary}/><Text style={styles.note}>Loading wallet…</Text></View>;
  if (error) return <View style={styles.container}><EmptyState icon={WalletIcon} title={error} /></View>;
  const purchaseRow = ({ item, index }) => <FadeIn index={index}><Row icon={item.product === 'vip' ? Crown : Coins}
    title={item.product === 'vip' ? `VIP ${item.durationDays ? `${item.durationDays} days` : 'plan'}` : `${Number(item.credits).toLocaleString()} Credits`}
    sub={[dateText(item.createdAtMs), PURCHASE_STATUS[item.status]].filter(Boolean).join(' · ')}
    right={<Text style={[styles.amount, item.status !== 'succeeded' && styles.muted]}>{formatPrice(item.amountMinor, item.currency)}</Text>} /></FadeIn>;
  const entryRow = ({ item, index }) => <FadeIn index={index}><Row icon={ENTRY_ICONS[item.type] || Coins}
    title={ENTRY_LABELS[item.type] || 'Adjustment'} sub={item.createdAtMs ? dateText(item.createdAtMs) : undefined}
    right={<Text style={[styles.amount, item.direction !== 'debit' && styles.credit]}>{item.direction === 'debit' ? '−' : '+'}{Number(item.credits).toLocaleString()} Credits</Text>} /></FadeIn>;
  const purchasesView = filter === 'Purchases';
  const header = <View>
    <FadeIn style={styles.balanceCard}>
      <Gradient colors={['#2B1720', '#1A181D']} radius={16} style={StyleSheet.absoluteFill} />
      <Text style={styles.balanceLabel}>Available Credits</Text>
      <View style={styles.balanceRow}><Coins color="#FFB547" size={30} /><Text style={styles.balanceValue}>{wallet.totalCredits.toLocaleString()}</Text></View>
    </FadeIn>
    {navigation?.navigate ? <Button title="Top up" accessibilityLabel="Recharge" style={{ marginTop: 10 }} onPress={() => navigation.navigate('RechargeHub')} /> : null}
    <View accessibilityRole="tablist" style={{ marginTop: 16, marginBottom: 4 }}><ChipBar options={WALLET_FILTERS.map((name) => ({ key: name, label: name }))} value={filter} onChange={setFilter} /></View>
  </View>;
  return <View style={styles.container}>
    {purchasesView && !purchases && !purchasesError ? <View style={styles.pad}>{header}<ActivityIndicator style={{ marginTop: 24 }} color={COLORS.primary} /></View>
      : <FlatList data={purchasesView ? purchases || [] : shown} keyExtractor={(item) => item.id || item.reference} contentContainerStyle={styles.pad}
        ListHeaderComponent={header}
        ListEmptyComponent={<Text style={styles.note}>{purchasesView ? (purchasesError ? 'Purchases could not be loaded.' : 'No purchases yet.') : 'No Credit activity here yet.'}</Text>}
        renderItem={purchasesView ? purchaseRow : entryRow} />}
  </View>;
};
const styles=StyleSheet.create({
  container:{flex:1,backgroundColor:COLORS.background},
  pad:{paddingHorizontal:18,paddingTop:8,paddingBottom:30},
  center:{flex:1,alignItems:'center',justifyContent:'center',backgroundColor:COLORS.background},
  balanceCard:{borderRadius:16,padding:20,alignItems:'center',overflow:'hidden',borderWidth:1,borderColor:COLORS.border},
  balanceLabel:{color:COLORS.textSecondary,fontSize:13,fontWeight:'600'},
  balanceRow:{flexDirection:'row',alignItems:'center',gap:10,marginTop:6},
  balanceValue:{color:COLORS.text,fontSize:34,fontWeight:'800'},
  amount:{color:COLORS.text,fontWeight:'700',fontSize:13.5},
  credit:{color:'#4ADE80'},
  muted:{color:COLORS.textSecondary},
  note:{color:COLORS.textSecondary,textAlign:'center',marginTop:20},
});
export default WalletScreen;
