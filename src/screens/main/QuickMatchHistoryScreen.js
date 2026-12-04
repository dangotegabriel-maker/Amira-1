import React from 'react';
import { FlatList, View } from 'react-native';
import { Sparkles } from 'lucide-react-native';
import { EmptyState, FadeIn, Row, Tag, UI } from '../../components/ui';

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
  if (!history.length) return <View style={{ flex: 1, backgroundColor: UI.bg, justifyContent: 'center' }}><EmptyState icon={Sparkles} title="No matches yet" sub="Your Quick Match results will show here." /></View>;
  return <FlatList style={{ flex: 1, backgroundColor: UI.bg }} data={history} keyExtractor={(item) => item.requestId} contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 4 }}
    renderItem={({ item, index }) => {
      const matched = Boolean(item.host?.uid);
      const label = LABELS[item.status] || 'Ended';
      return <FadeIn index={index}><Row
        image={matched ? (item.host.profilePic || null) : undefined} icon={matched ? undefined : Sparkles} name={item.host?.username}
        title={matched ? item.host.username : 'Quick Match'} sub={[matched ? label : label, when(item.createdAtMs)].filter(Boolean).join(' · ')}
        accessibilityLabel={matched ? `Open ${item.host.username}` : undefined}
        onPress={matched ? () => navigation.navigate('UserProfile', { userId: item.host.uid }) : undefined}
        right={matched ? <Tag label="View" /> : null} /></FadeIn>;
    }} />;
};
export default QuickMatchHistoryScreen;
