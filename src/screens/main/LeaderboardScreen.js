import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Image, StyleSheet, TouchableOpacity, View } from 'react-native';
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

  if (!host) return <View style={styles.container}><View style={styles.card}>
    <Text style={styles.cardTitle}>Supporter boards are private</Text>
    <Text style={styles.cardText}>Each Host sees their own top supporters. Your gifts are never shown publicly.</Text>
    <TouchableOpacity accessibilityRole="button" style={styles.button} onPress={() => navigation.navigate('GiftLedger', { type: 'sent' })}><Text style={styles.buttonText}>View my gift history</Text></TouchableOpacity>
  </View></View>;

  return <View style={styles.container}>
    <Text style={styles.caption}>Your top supporters from their most recent gifts</Text>
    {loading && !items.length ? <ActivityIndicator style={{ marginTop: 80 }} color={COLORS.primary} /> : <FlatList
      data={items} keyExtractor={(item) => item.uid} contentContainerStyle={styles.list} refreshing={loading} onRefresh={load}
      renderItem={({ item }) => <TouchableOpacity style={styles.row} onPress={() => navigation.navigate('UserProfile', { userId: item.uid })}>
        <Text style={[styles.rank, item.rank <= 3 && styles.topRank]}>{item.rank}</Text>
        {item.profilePic ? <Image source={{ uri: item.profilePic }} style={styles.avatar} /> : <View style={styles.avatar} />}
        <View style={{ flex: 1 }}><Text style={styles.name} numberOfLines={1}>{item.username || 'Amira user'}</Text><Text style={styles.meta}>{item.giftCount} {item.giftCount === 1 ? 'gift' : 'gifts'}</Text></View>
        <Text style={styles.amount}>{item.totalCredits.toLocaleString()}</Text>
      </TouchableOpacity>}
      ListEmptyComponent={<Text style={styles.empty}>{error || 'No gifts yet. Supporters appear here after their first gift.'}</Text>} />}
  </View>;
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.surfaceAlt },
  caption: { color: COLORS.textSecondary, fontSize: 12, paddingHorizontal: 16, paddingTop: 14 },
  list: { padding: 12, flexGrow: 1 },
  row: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 12, marginBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 11 },
  rank: { width: 26, textAlign: 'center', fontWeight: '900', color: COLORS.textSecondary, fontSize: 16 },
  topRank: { color: COLORS.primary },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: COLORS.border },
  name: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  meta: { color: COLORS.textSecondary, fontSize: 12, marginTop: 3 },
  amount: { fontWeight: '900', color: COLORS.primary },
  empty: { textAlign: 'center', color: COLORS.textSecondary, marginTop: 90, paddingHorizontal: 24, lineHeight: 21 },
  card: { margin: 20, padding: 22, backgroundColor: COLORS.surface, borderRadius: 18 },
  cardTitle: { fontSize: 18, fontWeight: '900', color: COLORS.text },
  cardText: { color: COLORS.textSecondary, marginTop: 8, lineHeight: 20 },
  button: { marginTop: 18, backgroundColor: COLORS.primary, borderRadius: 14, paddingVertical: 13, alignItems: 'center' },
  buttonText: { color: 'white', fontWeight: '800' },
});

export default LeaderboardScreen;
