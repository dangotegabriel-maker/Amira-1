import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { Coins, Trophy } from 'lucide-react-native';
import { Avatar, Button, Card, EmptyState, FadeIn, IconTile, Pressy, Screen } from '../../components/ui';
import { Text } from '../../components/ThemedText';
import { useFocusEffect } from '@react-navigation/native';
import { COLORS } from '../../theme/COLORS';
import { useUser } from '../../context/UserContext';
import { isApprovedHost } from '../../models/userModel';
import { useSessionGuard } from '../../hooks/useSessionGuard';
import { socialHubService } from '../../services/socialHubService';

// Hosts see their own top supporters. Supporter lists are never public, so
// Consumers see an explanation and a link to their own gift history.
const LeaderboardScreen = ({ navigation }) => {
  const { user } = useUser();
  const current = useSessionGuard();
  const host = isApprovedHost(user);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(host);
  const [error, setError] = useState('');
  const version = useRef(0);
  const load = useCallback(async () => {
    if (!host) return;
    const request = ++version.current;
    setLoading(true); setError('');
    try {
      const result = await socialHubService.topGifters();
      if (current() && request === version.current) setItems(Array.isArray(result?.items) ? result.items : []);
    } catch (_) {
      if (current() && request === version.current) setError('Supporters could not be loaded. Pull down to retry.');
    } finally {
      if (current() && request === version.current) setLoading(false);
    }
  }, [host, current]);
  useFocusEffect(useCallback(() => { load(); return () => { version.current++; }; }, [load]));

  if (!host) return <Screen><FadeIn><Card style={styles.card}>
    <IconTile icon={Trophy} size={60} radius={18} />
    <Text style={styles.cardTitle}>Supporter boards are private</Text>
    <Text style={styles.cardText}>Each Host sees their own top supporters. Your gifts are never shown publicly.</Text>
    <Button variant="ghost" title="View my gift history" onPress={() => navigation.navigate('GiftLedger', { type: 'sent' })} style={{ alignSelf: 'stretch', marginTop: 14 }} />
  </Card></FadeIn></Screen>;

  return <View style={styles.container}>
    {loading && !items.length ? <ActivityIndicator style={{ marginTop: 80 }} color={COLORS.primary} /> : <FlatList
      data={items} keyExtractor={(item) => item.uid} contentContainerStyle={styles.list} refreshing={loading} onRefresh={load}
      ListHeaderComponent={<Text style={styles.caption}>Your top supporters from their most recent gifts</Text>}
      renderItem={({ item, index }) => <FadeIn index={index}><Pressy style={styles.row} onPress={() => navigation.navigate('UserProfile', { userId: item.uid })}>
        <Text style={[styles.rank, item.rank <= 3 && styles.topRank]}>{item.rank}</Text>
        <Avatar uri={item.profilePic} name={item.username} size={44} ring={item.rank === 1 ? '#FFB547' : undefined} />
        <View style={{ flex: 1 }}><Text style={styles.name} numberOfLines={1}>{item.username || 'Amira user'}</Text><Text style={styles.meta}>{item.giftCount} {item.giftCount === 1 ? 'gift' : 'gifts'}</Text></View>
        <View style={styles.amountRow}><Coins color="#FFB547" size={14} /><Text style={styles.amount}>{item.totalCredits.toLocaleString()}</Text></View>
      </Pressy></FadeIn>}
      ListEmptyComponent={<EmptyState icon={Trophy} title="No supporters yet" sub={error || 'No gifts yet. Supporters appear here after their first gift.'} />} />}
  </View>;
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  caption: { color: COLORS.textSecondary, fontSize: 12.5, marginBottom: 4 },
  list: { paddingHorizontal: 18, paddingTop: 8, paddingBottom: 30, flexGrow: 1 },
  row: { paddingVertical: 11, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  rank: { width: 22, textAlign: 'center', fontWeight: '800', color: COLORS.textSecondary, fontSize: 15 },
  topRank: { color: '#FFB547' },
  name: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  meta: { color: COLORS.textSecondary, fontSize: 12, marginTop: 3 },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  amount: { fontWeight: '800', color: '#FFB547' },
  card: { alignItems: 'center', padding: 22 },
  cardTitle: { fontSize: 17, fontWeight: '800', color: COLORS.text, marginTop: 12, textAlign: 'center' },
  cardText: { color: COLORS.textSecondary, marginTop: 6, lineHeight: 19, textAlign: 'center', fontSize: 13 },
});

export default LeaderboardScreen;
