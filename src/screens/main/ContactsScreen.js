import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Image, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from '../../components/ThemedText';
import { useFocusEffect } from '@react-navigation/native';
import { COLORS } from '../../theme/COLORS';
import { useSessionGuard } from '../../hooks/useSessionGuard';
import { useActionLock } from '../../hooks/useActionLock';
import { socialHubService } from '../../services/socialHubService';
import { followService } from '../../services/followService';

export const CONTACT_TABS = [
  { key: 'fans', label: 'Fans', empty: 'No fans yet. People who follow you appear here.' },
  { key: 'following', label: 'Following', empty: "You aren't following anyone yet." },
  { key: 'friends', label: 'Friends', empty: 'Friends are people you follow who follow you back. Chat between friends is free.' },
  { key: 'close', label: 'Close friends', empty: 'Close friends are the friends you call, chat with and gift the most. Keep in touch and they will show here.' },
];

// Five small hearts that fill with how warm a friendship is (0 to 100).
const Warmth = ({ value }) => {
  const filled = Math.max(0, Math.min(5, Math.round(value / 20)));
  return <View style={styles.warmth} accessibilityLabel={`Warmth ${value} of 100`}>
    {[0, 1, 2, 3, 4].map((i) => <Text key={i} style={[styles.heart, i < filled && styles.heartOn]}>♥</Text>)}
  </View>;
};

const ContactsScreen = ({ navigation, route }) => {
  const current = useSessionGuard();
  const runAction = useActionLock(current);
  const initial = CONTACT_TABS.some((tab) => tab.key === route?.params?.tab) ? route.params.tab : 'fans';
  const [tab, setTab] = useState(initial);
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const version = useRef(0);
  const items = record?.tab === tab ? record.items : [];

  const load = useCallback(async () => {
    const request = ++version.current;
    setLoading(true); setError('');
    try {
      const result = await socialHubService.contacts(tab);
      if (current() && request === version.current) setRecord({ tab, items: Array.isArray(result?.items) ? result.items : [] });
    } catch (_) {
      if (current() && request === version.current) { setRecord({ tab, items: [] }); setError('Unable to load contacts. Pull down to try again.'); }
    } finally {
      if (current() && request === version.current) setLoading(false);
    }
  }, [tab, current]);
  useFocusEffect(useCallback(() => { load(); return () => { version.current++; }; }, [load]));

  const followBack = (person) => runAction(`follow:${person.uid}`, async () => {
    try {
      await followService.follow(person.uid, current);
      if (!current()) return;
      setRecord((value) => value && { ...value, items: value.items.map((item) => item.uid === person.uid ? { ...item, youFollow: true, isFriend: item.followsYou } : item) });
    } catch (_) {
      if (current()) Alert.alert('Unable to follow back', 'This person may no longer be available. Please try again later.');
    }
  });

  const renderItem = ({ item }) => (
    <TouchableOpacity style={styles.row} accessibilityLabel={`Open ${item.username || 'profile'}`} onPress={() => navigation.navigate('UserProfile', { userId: item.uid })}>
      {item.profilePic ? <Image source={{ uri: item.profilePic }} style={styles.avatar} /> : <View style={styles.avatar} />}
      <View style={styles.body}>
        <Text style={styles.name} numberOfLines={1}>{item.username || 'Amira user'}</Text>
        {typeof item.warmth === 'number' && item.warmth > 0 ? <View style={styles.metaRow}>
          <Text style={styles.meta}>{item.closeFriend ? 'Close friend' : 'Friends'}</Text><Warmth value={item.warmth} />
        </View> : <Text style={styles.meta}>{item.isFriend ? 'Friends' : item.followsYou ? 'Follows you' : item.youFollow ? 'Following' : ''}</Text>}
      </View>
      {!item.youFollow && item.followsYou
        ? <TouchableOpacity style={styles.followBack} accessibilityLabel={`Follow back ${item.username || ''}`.trim()} onPress={() => followBack(item)}><Text style={styles.followBackText}>Follow back</Text></TouchableOpacity>
        : <TouchableOpacity style={styles.message} accessibilityLabel={`Message ${item.username || ''}`.trim()} onPress={() => navigation.navigate('ChatDetail', { userId: item.uid, name: item.username })}><Text style={styles.messageText}>Message</Text></TouchableOpacity>}
    </TouchableOpacity>
  );

  return <View style={styles.container}>
    <View style={styles.tabs} accessibilityRole="tablist">
      {CONTACT_TABS.map((entry) => <TouchableOpacity key={entry.key} accessibilityRole="tab" accessibilityState={{ selected: tab === entry.key }} style={[styles.tab, tab === entry.key && styles.activeTab]} onPress={() => setTab(entry.key)}>
        <Text style={[styles.tabText, tab === entry.key && styles.activeTabText]}>{entry.label}</Text>
      </TouchableOpacity>)}
    </View>
    {loading && !items.length ? <ActivityIndicator style={{ marginTop: 80 }} color={COLORS.primary} /> : <FlatList
      data={items} keyExtractor={(item) => item.uid} renderItem={renderItem} contentContainerStyle={styles.list}
      refreshing={loading} onRefresh={load}
      ListEmptyComponent={<Text style={styles.empty}>{error || CONTACT_TABS.find((entry) => entry.key === tab).empty}</Text>} />}
  </View>;
};

const styles = StyleSheet.create({
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  warmth: { flexDirection: 'row', gap: 1 },
  heart: { color: '#F3D9E0', fontSize: 12 },
  heartOn: { color: COLORS.primary },
  container: { flex: 1, backgroundColor: COLORS.background },
  tabs: { flexDirection: 'row', backgroundColor: COLORS.surface, paddingHorizontal: 10, paddingTop: 6 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 13, borderBottomWidth: 3, borderBottomColor: 'transparent' },
  activeTab: { borderBottomColor: COLORS.primary },
  tabText: { fontWeight: '800', color: COLORS.textSecondary },
  activeTabText: { color: COLORS.primary },
  list: { padding: 12, flexGrow: 1 },
  row: { backgroundColor: COLORS.surface, borderRadius: 17, padding: 12, marginBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 11 },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: COLORS.border },
  body: { flex: 1 },
  name: { fontSize: 16, fontWeight: '900', color: COLORS.text },
  meta: { color: COLORS.textSecondary, fontSize: 12, marginTop: 3 },
  followBack: { backgroundColor: COLORS.primary, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8 },
  followBackText: { color: 'white', fontWeight: '800', fontSize: 12 },
  message: { borderWidth: 1, borderColor: COLORS.primary, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 7 },
  messageText: { color: COLORS.primary, fontWeight: '800', fontSize: 12 },
  empty: { textAlign: 'center', color: COLORS.textSecondary, marginTop: 90, lineHeight: 21, paddingHorizontal: 24 },
});

export default ContactsScreen;
