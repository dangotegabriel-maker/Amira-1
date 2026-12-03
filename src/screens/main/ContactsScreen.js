import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, StyleSheet, View } from 'react-native';
import { Users } from 'lucide-react-native';
import { Avatar, EmptyState, FadeIn, Pill, Pressy, TopTabs } from '../../components/ui';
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

  const renderItem = ({ item, index }) => {
    const sub = typeof item.warmth === 'number' && item.warmth > 0
      ? <View style={styles.metaRow}><Text style={styles.meta}>{item.closeFriend ? 'Close friend' : 'Friends'}</Text><Warmth value={item.warmth} /></View>
      : null;
    const action = !item.youFollow && item.followsYou
      ? <Pill active small label="Follow back" accessibilityLabel={`Follow back ${item.username || ''}`.trim()} onPress={() => followBack(item)} />
      : <Pill small label="Message" accessibilityLabel={`Message ${item.username || ''}`.trim()} onPress={() => navigation.navigate('ChatDetail', { userId: item.uid, name: item.username })} />;
    return <FadeIn index={index} from={10}>
      <Pressy style={styles.row} accessibilityLabel={`Open ${item.username || 'profile'}`} onPress={() => navigation.navigate('UserProfile', { userId: item.uid })}>
        <Avatar uri={item.profilePic} name={item.username} size={48} online={item.online} />
        <View style={styles.body}>
          <Text style={styles.name} numberOfLines={1}>{item.username || 'Amira user'}</Text>
          {sub || <Text style={styles.meta}>{item.isFriend ? 'Friends' : item.followsYou ? 'Follows you' : item.youFollow ? 'Following' : ''}</Text>}
        </View>
        {action}
      </Pressy>
    </FadeIn>;
  };

  return <View style={styles.container}>
    <View accessibilityRole="tablist"><TopTabs options={CONTACT_TABS} value={tab} onChange={setTab} /></View>
    {loading && !items.length ? <ActivityIndicator style={{ marginTop: 80 }} color={COLORS.primary} /> : <FlatList
      data={items} keyExtractor={(item) => item.uid} renderItem={renderItem} contentContainerStyle={styles.list}
      refreshing={loading} onRefresh={load}
      ListEmptyComponent={<EmptyState icon={Users} title={error ? 'Contacts unavailable' : CONTACT_TABS.find((entry) => entry.key === tab).label} sub={error || CONTACT_TABS.find((entry) => entry.key === tab).empty} />} />}
  </View>;
};

const styles = StyleSheet.create({
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 3 },
  warmth: { flexDirection: 'row', gap: 1 },
  heart: { color: COLORS.border, fontSize: 12 },
  heartOn: { color: COLORS.primary },
  container: { flex: 1, backgroundColor: COLORS.background },
  list: { paddingHorizontal: 18, paddingTop: 8, paddingBottom: 30, flexGrow: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  body: { flex: 1 },
  name: { fontSize: 15.5, fontWeight: '700', color: COLORS.text },
  meta: { color: COLORS.textSecondary, fontSize: 12.5, marginTop: 3 },
});

export default ContactsScreen;
