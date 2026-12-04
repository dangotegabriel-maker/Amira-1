import { withRouteSafety } from '../../navigation/routeSafety';
import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { AppHeader, EmptyState, FadeIn, Row, TopTabs } from '../../components/ui';
import { Text } from '../../components/ThemedText';
import { useFocusEffect } from '@react-navigation/native';
import { Coins, Gift } from 'lucide-react-native';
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
  const renderItem = ({ item, index }) => <FadeIn index={index}><Row
    image={item.counterpart?.profilePic || null} name={item.counterpart?.username || item.giftName}
    title={`${item.giftName} ${direction === 'sent' ? 'to' : 'from'} ${item.counterpart?.username || 'Amira user'}`}
    sub={[SOURCE[item.source], formatDate(item.createdAtMs)].filter(Boolean).join(' · ')}
    right={<View style={styles.amountRow}><Coins color="#FFB547" size={14} /><Text style={styles.amount}>{item.priceCredits}</Text></View>} /></FadeIn>;

  return <View style={styles.container}>
    <AppHeader title="Gift history" onBack={() => navigation.goBack()} />
    <TopTabs options={[{ key: 'sent', label: 'Sent' }, { key: 'received', label: 'Received' }]} value={direction} onChange={setDirection} />
    {items.length > 0 && <Text style={styles.summary}>Last {items.length} gifts · {total.toLocaleString()} Credits {direction === 'sent' ? 'spent' : 'in gift value'}</Text>}
    {loading && !items.length ? <ActivityIndicator style={{ marginTop: 80 }} color={COLORS.primary} /> : <FlatList
      data={items} keyExtractor={(item) => item.transactionId} renderItem={renderItem} contentContainerStyle={styles.list}
      refreshing={loading} onRefresh={load}
      ListEmptyComponent={<EmptyState icon={Gift} title={error ? 'Gift history unavailable' : 'No gifts yet'} sub={error || (direction === 'sent' ? "You haven't sent any gifts yet." : "You haven't received any gifts yet.")} />} />}
  </View>;
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  summary: { color: COLORS.textSecondary, fontSize: 12.5, paddingHorizontal: 18, paddingTop: 12 },
  list: { paddingHorizontal: 18, paddingTop: 4, paddingBottom: 30, flexGrow: 1 },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  amount: { fontWeight: '800', color: '#FFB547' },
});

export default withRouteSafety('GiftLedger', GiftLedgerScreen);
