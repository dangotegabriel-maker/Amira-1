import React from 'react';
import { Image, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from './ThemedText';
import { COLORS } from '../theme/COLORS';

// Thumb rail on the right of a full-screen feed page. Each action is a big
// round button with a short label underneath.
export const RailButton = ({ icon, label, onPress, tone, accessibilityLabel, disabled }) => (
  <TouchableOpacity disabled={disabled} accessibilityLabel={accessibilityLabel || label} onPress={onPress} style={styles.item} hitSlop={6}>
    <View style={[styles.circle, tone === 'call' && styles.call, tone === 'gift' && styles.gift, tone === 'plain' && styles.plain, disabled && { opacity: 0.5 }]}>{icon}</View>
    {label ? <Text style={styles.label} numberOfLines={1}>{label}</Text> : null}
  </TouchableOpacity>
);

export const RailAvatar = ({ uri, ring, onPress, accessibilityLabel, badge }) => (
  <TouchableOpacity accessibilityLabel={accessibilityLabel} onPress={onPress} style={styles.item}>
    <View style={[styles.avatarRing, ring && styles.storyRing]}>{uri ? <Image source={{ uri }} style={styles.avatar} /> : <View style={[styles.avatar, { backgroundColor: COLORS.surfaceAlt }]} />}</View>
    {badge ? <View style={styles.badge}>{badge}</View> : null}
  </TouchableOpacity>
);

const FeedRail = ({ children, style }) => <View style={[styles.rail, style]}>{children}</View>;

const styles = StyleSheet.create({
  rail: { position: 'absolute', right: 12, alignItems: 'center', gap: 16 },
  item: { alignItems: 'center', minWidth: 60 },
  circle: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  plain: { backgroundColor: 'rgba(0,0,0,.28)' },
  gift: { backgroundColor: COLORS.secondary, shadowColor: COLORS.secondary, shadowOpacity: 0.45, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
  call: { width: 66, height: 66, borderRadius: 33, backgroundColor: COLORS.primary, shadowColor: COLORS.primary, shadowOpacity: 0.55, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 8, borderWidth: 3, borderColor: 'rgba(255,255,255,.25)' },
  label: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800', marginTop: 4, textShadowColor: 'rgba(0,0,0,.6)', textShadowRadius: 4 },
  avatarRing: { width: 52, height: 52, borderRadius: 26, borderWidth: 2, borderColor: COLORS.border, padding: 2 },
  storyRing: { borderColor: COLORS.primary, borderWidth: 3 },
  avatar: { width: '100%', height: '100%', borderRadius: 24 },
  badge: { position: 'absolute', bottom: -8, width: 22, height: 22, borderRadius: 11, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
});
export default FeedRail;
