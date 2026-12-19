import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, ScrollView, StyleSheet, View } from 'react-native';
import { ChevronDown } from 'lucide-react-native';
import { Text } from './ThemedText';
import { FadeIn, Gradient, Pressy } from './ui';
import { COLORS } from '../theme/COLORS';

const NEW_MS = 60 * 60 * 1000;
const RING = [COLORS.primary, COLORS.secondary, '#FF7A3D', COLORS.primary];

// The pink and gold ring turns slowly around a Host who has a story.
export const StoryRing = ({ size = 60, seen, children, width = 2.5 }) => {
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (seen || process.env.NODE_ENV === 'test') return undefined;
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 3200, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [seen, spin]);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
    {seen ? <View style={[StyleSheet.absoluteFill, { borderRadius: size / 2, backgroundColor: 'rgba(255,255,255,0.35)' }]} />
      : <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ rotate }] }]}><Gradient colors={RING} radius={size / 2} style={StyleSheet.absoluteFill} /></Animated.View>}
    <View style={{ width: size - width * 2, height: size - width * 2, borderRadius: (size - width * 2) / 2, borderWidth: 2.5, borderColor: COLORS.background, overflow: 'hidden', backgroundColor: COLORS.surfaceAlt }}>{children}</View>
  </View>;
};

const latestStoryMs = (host) => Math.max(0, ...(host.stories || []).map((story) => Number(story?.createdAtMs) || 0));

// Row of story circles that sits over the top of the For You card.
const StoriesStrip = ({ hosts, isSeen, onOpen, now = Date.now() }) => <FadeIn from={-8} duration={260}>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} style={styles.strip}>
    {hosts.map((host, index) => {
      const seen = isSeen(host);
      const fresh = !seen && now - latestStoryMs(host) < NEW_MS;
      const online = host.hostStatus?.availability === 'online';
      return <Pressy key={host.uid} scaleTo={0.9} accessibilityRole="button" accessibilityLabel={`Watch ${host.username} story`} onPress={() => onOpen(index)} style={styles.item}>
        <View>
          <StoryRing seen={seen}><Image source={{ uri: host.storyThumbnail || host.profilePic }} style={styles.image} /></StoryRing>
          {fresh ? <View style={styles.newTag}><Text style={styles.newText}>NEW</Text></View> : online ? <View style={styles.online} /> : null}
        </View>
        <Text style={[styles.name, seen && { opacity: 0.7 }]} numberOfLines={1}>{host.username}</Text>
      </Pressy>;
    })}
  </ScrollView>
</FadeIn>;

// After the first swipe the strip shrinks into this small pill.
export const StoriesPill = ({ hosts, onPress }) => <FadeIn from={-6} duration={220} style={styles.pillWrap}>
  <Pressy scaleTo={0.94} accessibilityRole="button" accessibilityLabel={`Show ${hosts.length} stories`} onPress={onPress} style={styles.pill}>
    <View style={styles.stack}>{hosts.slice(0, 3).map((host, i) => <Image key={host.uid} source={{ uri: host.storyThumbnail || host.profilePic }} style={[styles.stackImg, i > 0 && { marginLeft: -9 }]} />)}</View>
    <Text style={styles.pillText}>{hosts.length} {hosts.length === 1 ? 'story' : 'stories'}</Text>
    <ChevronDown color="#FFFFFF" size={15} />
  </Pressy>
</FadeIn>;

const styles = StyleSheet.create({
  strip: { marginTop: 10, marginHorizontal: -16, flexGrow: 0 },
  row: { paddingHorizontal: 16, gap: 12 },
  item: { width: 62, alignItems: 'center' },
  image: { width: '100%', height: '100%' },
  name: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '600', marginTop: 4, maxWidth: 62, textShadowColor: 'rgba(0,0,0,.7)', textShadowRadius: 4 },
  newTag: { position: 'absolute', bottom: -5, alignSelf: 'center', backgroundColor: COLORS.primary, borderRadius: 5, borderWidth: 1.5, borderColor: COLORS.background, paddingHorizontal: 5, paddingVertical: 1 },
  newText: { color: '#FFFFFF', fontSize: 8.5, fontWeight: '900', letterSpacing: 0.4 },
  online: { position: 'absolute', right: 2, bottom: 3, width: 14, height: 14, borderRadius: 7, backgroundColor: COLORS.online, borderWidth: 2.5, borderColor: COLORS.background },
  pillWrap: { alignItems: 'center', marginTop: 10 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 36, paddingLeft: 5, paddingRight: 11, borderRadius: 18, backgroundColor: 'rgba(26,24,29,0.85)', borderWidth: 1, borderColor: COLORS.border },
  stack: { flexDirection: 'row' },
  stackImg: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: COLORS.primary, backgroundColor: COLORS.surfaceAlt },
  pillText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
});

export default StoriesStrip;
