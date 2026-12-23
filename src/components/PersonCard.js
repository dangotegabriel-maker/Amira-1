import React from 'react';
import { Image, StyleSheet, TouchableOpacity, View } from 'react-native';
import { MessageCircle, Video } from 'lucide-react-native';
import { Text } from './ThemedText';
import { Pressy } from './ui';
import { COLORS } from '../theme/COLORS';

// One person in a two-column feed. Nothing sits on the photo: the name, status
// and button are all below it, so a face is never covered.
const PersonCard = ({ name, age, uri, onImageError, dot, meta, badge, action = 'chat', actionLabel, onAction, onPress }) => {
  const Icon = action === 'call' ? Video : MessageCircle;
  return <Pressy scaleTo={0.98} outerStyle={styles.outer} style={styles.card} onPress={onPress} accessibilityRole="button" accessibilityLabel={`Open ${name} profile`}>
    <View style={styles.photo}>
      {uri ? <Image source={{ uri }} onError={onImageError} style={styles.image} resizeMode="cover" />
        : <View style={styles.placeholder}><Text style={styles.initial}>{name?.[0]?.toUpperCase() || '?'}</Text></View>}
    </View>
    <View style={styles.footer}>
      <View style={styles.text}>
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>{name}{age ? `, ${age}` : ''}</Text>
          {badge ? <Text style={styles.badge} accessibilityLabel={badge.label}>{badge.icon}</Text> : null}
        </View>
        <View style={styles.metaRow}>
          {dot ? <View style={[styles.dot, { backgroundColor: dot }]} /> : null}
          {meta ? <Text style={styles.meta} numberOfLines={1}>{meta}</Text> : null}
        </View>
      </View>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={actionLabel} onPress={onAction} hitSlop={6} style={[styles.action, action === 'call' ? styles.call : styles.chat]}>
        <Icon color={action === 'call' ? '#FFFFFF' : COLORS.primary} fill={action === 'call' ? '#FFFFFF' : 'none'} size={18} />
      </TouchableOpacity>
    </View>
  </Pressy>;
};

// Shared spacing for the FlatList that holds the cards.
export const personGrid = StyleSheet.create({
  row: { justifyContent: 'space-between' },
  content: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 24 },
});

const styles = StyleSheet.create({
  outer: { width: '48.6%', marginBottom: 10 },
  card: { borderRadius: 18, overflow: 'hidden', backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  photo: { width: '100%', aspectRatio: 0.84, overflow: 'hidden', backgroundColor: COLORS.surfaceAlt },
  // Taller than its frame and pinned to the top, so a crop trims the bottom and not the face.
  image: { position: 'absolute', top: 0, left: 0, width: '100%', aspectRatio: 0.75 },
  placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  initial: { color: COLORS.textSecondary, fontSize: 52, fontWeight: '900' },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 11, paddingRight: 8, paddingVertical: 8 },
  text: { flex: 1, minWidth: 0 },
  name: { color: COLORS.text, fontSize: 14.5, fontWeight: '800', flexShrink: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 }, badge: { fontSize: 13 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2, minHeight: 16 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  meta: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '600', flexShrink: 1 },
  action: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  call: { backgroundColor: COLORS.primary }, chat: { backgroundColor: COLORS.surfaceAlt },
});
export default PersonCard;
