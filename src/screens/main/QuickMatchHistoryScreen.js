import React from 'react';
import { FlatList, Image, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from '../../components/ThemedText';
import { Sparkles } from 'lucide-react-native';
import { COLORS } from '../../theme/COLORS';

const LABELS = {
  connected: 'Matched', completed: 'Matched', connecting: 'Connecting', offering: 'Searching', searching: 'Searching',
  no_match: 'No one available', cancelled: 'Cancelled', expired: 'Timed out', connection_failed: 'Could not connect',
};
const when = (ms) => {
  if (!ms) return '';
  const d = new Date(ms);
  return `${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}, ${d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`;
};

// Recent Quick Match attempts, newest first. Matched Hosts open their profile.
const QuickMatchHistoryScreen = ({ navigation, route }) => {
  const history = Array.isArray(route?.params?.history) ? route.params.history : [];
  if (!history.length) return <View style={styles.empty}><Sparkles color={COLORS.primary} size={40} />
    <Text style={styles.emptyTitle}>No matches yet</Text>
    <Text style={styles.emptyText}>Your Quick Match results will show here.</Text></View>;
  return <FlatList style={styles.list} data={history} keyExtractor={(item) => item.requestId} contentContainerStyle={{ padding: 16 }}
    renderItem={({ item }) => {
      const matched = Boolean(item.host?.uid);
      const Row = matched ? TouchableOpacity : View;
      return <Row style={styles.row} {...(matched ? { accessibilityLabel: `Open ${item.host.username}`, onPress: () => navigation.navigate('UserProfile', { userId: item.host.uid }) } : {})}>
        {item.host?.profilePic ? <Image source={{ uri: item.host.profilePic }} style={styles.avatar} />
          : <View style={[styles.avatar, styles.avatarEmpty]}><Sparkles color={COLORS.primary} size={18} /></View>}
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{matched ? item.host.username : 'Quick Match'}</Text>
          <Text style={styles.meta}>{when(item.createdAtMs)}</Text>
        </View>
        <Text style={[styles.status, matched && styles.matched]}>{LABELS[item.status] || 'Ended'}</Text>
      </Row>;
    }} />;
};
const styles = StyleSheet.create({
  list: { flex: 1, backgroundColor: COLORS.background },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: COLORS.surface, borderRadius: 14, padding: 12, marginBottom: 10 },
  avatar: { width: 44, height: 44, borderRadius: 22 },
  avatarEmpty: { backgroundColor: COLORS.primarySoft, alignItems: 'center', justifyContent: 'center' },
  name: { color: COLORS.text, fontWeight: '800', fontSize: 15 },
  meta: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },
  status: { color: COLORS.textSecondary, fontWeight: '700', fontSize: 12 },
  matched: { color: COLORS.primary },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30, backgroundColor: COLORS.background },
  emptyTitle: { color: COLORS.text, fontSize: 20, fontWeight: '900', marginTop: 14 },
  emptyText: { color: COLORS.textSecondary, marginTop: 6, textAlign: 'center' },
});
export default QuickMatchHistoryScreen;
