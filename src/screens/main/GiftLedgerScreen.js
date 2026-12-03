import { withRouteSafety } from '../../navigation/routeSafety';
import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Image, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from '../../components/ThemedText';
import { useFocusEffect } from '@react-navigation/native';
import { ChevronLeft, Gift } from 'lucide-react-native';
import { COLORS } from '../../theme/COLORS';
import { useUser } from '../../context/UserContext';
import { isApprovedHost } from '../../models/userModel';
import { useSessionGuard } from '../../hooks/useSessionGuard';
import { socialHubService } from '../../services/socialHubService';

const formatDate = (ms) => (ms ? new Date(ms).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
const SOURCE = { messages: 'in chat', chat: 'in chat', call: 'during a call', live: 'in a live room' };

const GiftLedgerScreen = ({ route, navigation }) => {
  const { user } = useUser();
  const current = useSessionGuard();
  const host = isApprovedHost(user);
  const [direction, setDirection] = useState(route?.params?.type || (host ? 'received' : 'sent'));
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const version = useRef(0);
  const items = record?.direction === direction ? record.items : [];

  const load = useCallback(async () => {
    const request = ++version.current;
    setLoading(true); setError('');
    try {
      const result = await socialHubService.giftHistory(direction);
      if (current() && request === version.current) setRecord({ direction, items: Array.isArray(result?.items) ? result.items : [] });
    } catch (_) {
      if (current() && request === version.current) { setRecord({ direction, items: [] }); setError('Gift history could not be loaded. Pull down to retry.'); }
    } finally {
      if (current() && request === version.current) setLoading(false);
    }
  }, [direction, current]);
  useFocusEffect(useCallback(() => { load(); return () => { version.current++; }; }, [load]));

  const total = items.reduce((sum, item) => sum + (Number.isSafeInteger(item.priceCredits) ? item.priceCredits : 0), 0);
  const renderItem = ({ item }) => (
    <View style={styles.row}>
      {item.counterpart?.profilePic ? <Image source={{ uri: item.counterpart.profilePic }} style={styles.avatar} /> : <View style={[styles.avatar, styles.giftIcon]}><Gift color={COLORS.primary} size={22} /></View>}
      <View style={styles.body}>
        <Text style={styles.name} numberOfLines={1}>{item.giftName} {direction === 'sent' ? 'to' : 'from'} {item.counterpart?.username || 'Amira user'}</Text>
        <Text style={styles.meta}>{[SOURCE[item.source], formatDate(item.createdAtMs)].filter(Boolean).join(' · ')}</Text>
      </View>
      <Text style={styles.amount}>{item.priceCredits}</Text>
    </View>
  );

  return <View style={styles.container}>
    <View style={styles.header}>
      <TouchableOpacity accessibilityLabel="Go back" onPress={() => navigation.goBack()}><ChevronLeft color={COLORS.text} size={28} /></TouchableOpacity>
      <Text style={styles.title}>Gift History</Text>
      <View style={{ width: 28 }} />
    </View>
    <View style={styles.tabs}>
      {['sent', 'received'].map((key) => <TouchableOpacity key={key} accessibilityRole="tab" accessibilityState={{ selected: direction === key }} style={[styles.tab, direction === key && styles.activeTab]} onPress={() => setDirection(key)}>
        <Text style={[styles.tabText, direction === key && styles.activeTabText]}>{key === 'sent' ? 'Sent' : 'Received'}</Text>
      </TouchableOpacity>)}
    </View>
    {items.length > 0 && <Text style={styles.summary}>Last {items.length} gifts · {total.toLocaleString()} Credits {direction === 'sent' ? 'spent' : 'in gift value'}</Text>}
    {loading && !items.length ? <ActivityIndicator style={{ marginTop: 80 }} color={COLORS.primary} /> : <FlatList
      data={items} keyExtractor={(item) => item.transactionId} renderItem={renderItem} contentContainerStyle={styles.list}
      refreshing={loading} onRefresh={load}
      ListEmptyComponent={<View style={styles.empty}><Gift color="#CCC" size={56} /><Text style={styles.emptyText}>{error || (direction === 'sent' ? "You haven't sent any gifts yet." : "You haven't received any gifts yet.")}</Text></View>} />}
  </View>;
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.surfaceAlt },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 15, paddingTop: 50, paddingBottom: 15, backgroundColor: COLORS.surface },
  title: { fontSize: 18, fontWeight: 'bold', color: COLORS.text },
  tabs: { flexDirection: 'row', backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: '#EEE' },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 12, borderBottomWidth: 3, borderBottomColor: 'transparent' },
  activeTab: { borderBottomColor: COLORS.primary },
  tabText: { fontWeight: '800', color: COLORS.textSecondary },
  activeTabText: { color: COLORS.primary },
  summary: { color: COLORS.textSecondary, fontSize: 12, paddingHorizontal: 16, paddingTop: 12 },
  list: { padding: 12, flexGrow: 1 },
  row: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 12, marginBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 11 },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: COLORS.surfaceAlt },
  giftIcon: { alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1 },
  name: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  meta: { color: COLORS.textSecondary, fontSize: 12, marginTop: 3 },
  amount: { fontWeight: '900', color: COLORS.primary },
  empty: { alignItems: 'center', marginTop: 90, paddingHorizontal: 30 },
  emptyText: { color: COLORS.textSecondary, marginTop: 15, fontSize: 15, textAlign: 'center' },
});

export default withRouteSafety('GiftLedger', GiftLedgerScreen);
