import {useSessionGuard} from '../../hooks/useSessionGuard';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from '../../components/ThemedText';
import { Wallet } from 'lucide-react-native';
import { COLORS } from '../../theme/COLORS';
import { creditWalletService } from '../../services/creditWalletService';
import { formatPrice } from '../../utils/formatPrice';

export const WALLET_FILTERS = ['All', 'Purchases', 'Spent', 'Bonus'];
const ENTRY_LABELS = {
  recharge: 'Credits purchased', recharge_reversal: 'Purchase reversed', bonus_grant: 'Bonus Credits', consumer_task_reward: 'Task reward',
  video_call_increment: 'Video call', gift_send: 'Gift sent', gift: 'Gift sent', message_access_unlock: 'Chat unlocked', message_access_refund: 'Chat refund',
};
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
  if (error) return <View style={styles.container}><Text style={styles.error}>{error}</Text></View>;
  const purchaseRow = ({ item }) => <View style={styles.entry}>
    <View style={{ flex: 1 }}>
      <Text style={styles.entryType}>{item.product === 'vip' ? `VIP ${item.durationDays ? `${item.durationDays} days` : 'plan'}` : `${Number(item.credits).toLocaleString()} Credits`}</Text>
      <Text style={styles.entryMeta}>{[dateText(item.createdAtMs), PURCHASE_STATUS[item.status]].filter(Boolean).join(' · ')}</Text>
    </View>
    <Text style={[styles.entryAmount, item.status !== 'succeeded' && styles.muted]}>{formatPrice(item.amountMinor, item.currency)}</Text>
  </View>;
  const entryRow = ({ item }) => <View style={styles.entry}>
    <View style={{ flex: 1 }}>
      <Text style={styles.entryType}>{ENTRY_LABELS[item.type] || 'Adjustment'}</Text>
      {item.createdAtMs ? <Text style={styles.entryMeta}>{dateText(item.createdAtMs)}</Text> : null}
    </View>
    <Text style={[styles.entryAmount, item.direction === 'debit' && styles.debit]}>{item.direction === 'debit' ? '−' : '+'}{Number(item.credits).toLocaleString()} Credits</Text>
  </View>;
  const purchasesView = filter === 'Purchases';
  return <View style={styles.container}>
    <View style={styles.balanceCard}><Wallet color={COLORS.white} size={26}/><Text style={styles.balanceLabel}>Available Credits</Text><Text style={styles.balanceValue}>{wallet.totalCredits.toLocaleString()}</Text>
      {navigation?.navigate ? <TouchableOpacity accessibilityLabel="Recharge" style={styles.recharge} onPress={() => navigation.navigate('RechargeHub')}><Text style={styles.rechargeText}>Recharge</Text></TouchableOpacity> : null}</View>
    <View style={styles.filters} accessibilityRole="tablist">{WALLET_FILTERS.map((name) => <TouchableOpacity key={name} accessibilityRole="tab" accessibilityState={{ selected: filter === name }} style={[styles.filter, filter === name && styles.filterOn]} onPress={() => setFilter(name)}><Text style={[styles.filterText, filter === name && styles.filterTextOn]}>{name}</Text></TouchableOpacity>)}</View>
    {purchasesView && !purchases && !purchasesError ? <ActivityIndicator style={{ marginTop: 24 }} color={COLORS.primary} />
      : <FlatList data={purchasesView ? purchases || [] : shown} keyExtractor={(item) => item.id || item.reference} contentContainerStyle={{ paddingBottom: 30 }}
        ListEmptyComponent={<Text style={styles.note}>{purchasesView ? (purchasesError ? 'Purchases could not be loaded.' : 'No purchases yet.') : 'No Credit activity here yet.'}</Text>}
        renderItem={purchasesView ? purchaseRow : entryRow} />}
  </View>;
};
const styles=StyleSheet.create({container:{flex:1,backgroundColor:COLORS.background,padding:16},center:{flex:1,alignItems:'center',justifyContent:'center'},
  balanceCard:{backgroundColor:COLORS.primary,padding:22,borderRadius:22,alignItems:'center'},balanceLabel:{color:'rgba(255,255,255,0.85)',fontSize:14,marginTop:8},balanceValue:{color:COLORS.white,fontSize:32,fontWeight:'900',marginTop:4},
  recharge:{marginTop:12,backgroundColor:COLORS.surface,borderRadius:18,paddingHorizontal:22,height:36,justifyContent:'center'},rechargeText:{color:COLORS.primary,fontWeight:'900'},
  filters:{flexDirection:'row',gap:8,marginTop:18,marginBottom:12},filter:{paddingHorizontal:14,height:34,borderRadius:17,backgroundColor:COLORS.surface,justifyContent:'center',borderWidth:1,borderColor:COLORS.divider},filterOn:{backgroundColor:COLORS.primary,borderColor:COLORS.primary},filterText:{color:COLORS.text,fontWeight:'700'},filterTextOn:{color:'white'},
  entry:{backgroundColor:COLORS.surface,padding:14,borderRadius:12,marginBottom:8,flexDirection:'row',alignItems:'center',gap:10},entryType:{color:COLORS.text,fontWeight:'700'},entryMeta:{color:COLORS.textSecondary,fontSize:12,marginTop:2},entryAmount:{color:COLORS.primary,fontWeight:'800'},debit:{color:COLORS.text},muted:{color:COLORS.textSecondary},
  note:{color:COLORS.textSecondary,textAlign:'center',marginTop:12},error:{color:COLORS.text,textAlign:'center',marginTop:30}});
export default WalletScreen;
