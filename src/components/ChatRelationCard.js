import React from 'react';
import { ActivityIndicator, Image, StyleSheet, View } from 'react-native';
import { Heart, UserCheck, UserPlus } from 'lucide-react-native';
import { Text } from './ThemedText';
import { Pressy } from './ui';
import { COLORS } from '../theme/COLORS';

// Who-follows-who, worded for the chat's top card.
export const relationState = (relation) => {
  if (!relation || relation.blocked || relation.valid === false) return null;
  if (relation.following && relation.followedBy) return 'friends';
  if (relation.following) return 'following';
  if (relation.followedBy) return 'follows_you';
  return 'none';
};

const COPY = {
  friends: { pill: 'Friends', sub: () => 'You follow each other' },
  following: { pill: 'Following', sub: (name) => `You follow ${name}. Friends when they follow back` },
  follows_you: { pill: 'Follow back', sub: (name) => `${name} follows you. Follow back to become friends` },
  none: { pill: 'Follow', sub: () => 'Follow each other to become friends' },
};

// Stays pinned at the top of the chat so the relationship is always visible,
// instead of repeating "you are friends" lines in the conversation.
const ChatRelationCard = ({ relation, name, photo, onFollow, onOpenProfile, busy }) => {
  const state = relationState(relation);
  if (!state) return null;
  const copy = COPY[state];
  const action = state === 'none' || state === 'follows_you';
  const Icon = state === 'friends' ? Heart : state === 'following' ? UserCheck : UserPlus;
  return (
    <View style={styles.card} testID="chat-relation-card">
      <Pressy accessibilityLabel="Open profile" onPress={onOpenProfile} style={styles.who} outerStyle={{ flex: 1 }} scaleTo={0.99}>
        {photo ? <Image source={{ uri: photo }} style={styles.avatar} /> : <View style={[styles.avatar, styles.avatarEmpty]}><Text style={styles.letter}>{String(name || '?').slice(0, 1).toUpperCase()}</Text></View>}
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={styles.name}>{name}</Text>
          <Text numberOfLines={1} style={styles.sub}>{copy.sub(name)}</Text>
        </View>
      </Pressy>
      {action ? (
        <Pressy accessibilityLabel={copy.pill} disabled={busy} onPress={onFollow} style={[styles.pill, styles.pillAction]}>
          {busy ? <ActivityIndicator size="small" color="#FFFFFF" /> : <><Icon color="#FFFFFF" size={14} /><Text style={styles.pillActionText}>{copy.pill}</Text></>}
        </Pressy>
      ) : (
        <View accessibilityLabel={`Relationship: ${copy.pill}`} style={[styles.pill, state === 'friends' ? styles.pillFriends : styles.pillQuiet]}>
          <Icon color={state === 'friends' ? COLORS.primary : COLORS.textSecondary} fill={state === 'friends' ? COLORS.primary : 'transparent'} size={13} />
          <Text style={state === 'friends' ? styles.pillFriendsText : styles.pillQuietText}>{copy.pill}</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 12, marginTop: 8, marginBottom: 2, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 18, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  who: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: COLORS.primarySoft },
  avatarEmpty: { alignItems: 'center', justifyContent: 'center' },
  letter: { color: COLORS.primary, fontWeight: '800' },
  name: { color: COLORS.text, fontSize: 14.5, fontWeight: '800' },
  sub: { color: COLORS.textSecondary, fontSize: 12, marginTop: 1 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, height: 32, borderRadius: 16, minWidth: 84, justifyContent: 'center' },
  pillAction: { backgroundColor: COLORS.primary },
  pillActionText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12.5 },
  pillFriends: { backgroundColor: COLORS.primarySoft, borderWidth: 1, borderColor: 'rgba(255,77,122,0.45)' },
  pillFriendsText: { color: COLORS.primary, fontWeight: '800', fontSize: 12.5 },
  pillQuiet: { borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surfaceAlt },
  pillQuietText: { color: COLORS.textSecondary, fontWeight: '700', fontSize: 12.5 },
});

export default ChatRelationCard;
