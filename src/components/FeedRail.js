import React from 'react';
import { Animated, Image, StyleSheet, View } from 'react-native';
import { Text } from './ThemedText';
import { Gradient, Pressy, usePulse } from './ui';
import { COLORS } from '../theme/COLORS';
import { StoryRing } from './StoriesStrip';

// Thumb rail on the right of a full-screen feed page: plain white icons, a
// gold gift button and the big pink call button with a soft pulsing halo.
export const RailButton = ({ icon, label, onPress, tone, accessibilityLabel, disabled }) => {
  const halo = usePulse(tone === 'call' && !disabled, 1.18, 1100);
  const body = tone === 'call'
    ? <View style={styles.callWrap}>
      <Animated.View pointerEvents="none" style={[styles.halo, { transform: [{ scale: halo }] }]} />
      <View style={[styles.call, disabled && { opacity: 0.5 }]}>{icon}</View>
    </View>
    : tone === 'gift' ? <Gradient colors={[COLORS.secondary, '#FF7A3D']} radius={31} style={styles.gift}>{icon}</Gradient>
      : <View style={[styles.plain, disabled && { opacity: 0.5 }]}>{icon}</View>;
  return <Pressy scaleTo={0.88} disabled={disabled} accessibilityRole="button" accessibilityLabel={accessibilityLabel || label} onPress={onPress} style={styles.item} hitSlop={6}>
    {body}
    {label ? <Text style={styles.label} numberOfLines={1}>{label}</Text> : null}
  </Pressy>;
};

export const RailAvatar = ({ uri, ring, seen, onPress, accessibilityLabel, badge }) => (
  <View style={styles.item}>
    <Pressy scaleTo={0.9} accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress}>
      {ring ? <StoryRing size={56} seen={seen}>{uri ? <Image source={{ uri }} style={styles.avatar} /> : null}</StoryRing>
        : <View style={styles.avatarRing}>{uri ? <Image source={{ uri }} style={styles.avatar} /> : <View style={[styles.avatar, { backgroundColor: COLORS.surfaceAlt }]} />}</View>}
    </Pressy>
    {badge ? <View style={styles.badge}>{badge}</View> : null}
  </View>
);

const FeedRail = ({ children, style }) => <View style={[styles.rail, style]}>{children}</View>;

const styles = StyleSheet.create({
  rail: { position: 'absolute', right: 12, alignItems: 'center', gap: 18 },
  item: { alignItems: 'center', minWidth: 60 },
  plain: { width: 44, height: 40, alignItems: 'center', justifyContent: 'center' },
  gift: { width: 62, height: 62, alignItems: 'center', justifyContent: 'center' },
  callWrap: { width: 82, height: 82, alignItems: 'center', justifyContent: 'center', marginVertical: -6 },
  halo: { position: 'absolute', width: 82, height: 82, borderRadius: 41, backgroundColor: 'rgba(255,77,122,0.3)' },
  call: { width: 70, height: 70, borderRadius: 35, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center', shadowColor: COLORS.primary, shadowOpacity: 0.5, shadowRadius: 24, shadowOffset: { width: 0, height: 8 }, elevation: 10 },
  label: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '700', marginTop: 3, textShadowColor: 'rgba(0,0,0,.6)', textShadowRadius: 4 },
  avatarRing: { width: 52, height: 52, borderRadius: 26, borderWidth: 2, borderColor: '#FFFFFF', overflow: 'hidden' },
  storyRing: { borderColor: COLORS.primary, borderWidth: 3 },
  avatar: { width: '100%', height: '100%' },
  badge: { position: 'absolute', bottom: -9, width: 22, height: 22, borderRadius: 11, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
});
export default FeedRail;
