import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Dimensions, Easing, Modal, StyleSheet, View } from 'react-native';
import Svg, { Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import { Text } from './ThemedText';
import GiftArt, { TIER_STYLE, emojiOf, tierOf } from './GiftArt';
import { hapticService } from '../services/hapticService';

// Premium send celebration. Every gift pops in big with a shockwave ring and
// a burst of sparkles; pricier tiers add rotating light rays, more particles,
// a tier badge and a longer show, so a Castle feels very different from a Rose.

const TIER_SHOW = {
  sweet: { duration: 2100, particles: 12, rays: false, dim: 0.35, badge: null },
  luxe: { duration: 2500, particles: 16, rays: false, dim: 0.45, badge: 'LUXE GIFT' },
  royal: { duration: 2900, particles: 22, rays: true, dim: 0.6, badge: 'ROYAL GIFT' },
  legendary: { duration: 3500, particles: 30, rays: true, dim: 0.78, badge: 'LEGENDARY GIFT' },
};

const Rays = ({ color, size }) => {
  const half = size / 2, count = 14, path = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2, w = Math.PI / count / 1.6;
    path.push(`M${half},${half} L${half + Math.cos(a - w) * half},${half + Math.sin(a - w) * half} L${half + Math.cos(a + w) * half},${half + Math.sin(a + w) * half} Z`);
  }
  return <Svg width={size} height={size}>
    <Defs><RadialGradient id="burstRays" cx="50%" cy="50%" r="50%">
      <Stop offset="0" stopColor={color} stopOpacity="0.75" />
      <Stop offset="1" stopColor={color} stopOpacity="0" />
    </RadialGradient></Defs>
    <Path d={path.join(' ')} fill="url(#burstRays)" />
  </Svg>;
};

const GiftBurst = ({ gift, onDone }) => {
  const tier = tierOf(gift), show = TIER_SHOW[tier], look = TIER_STYLE[tier];
  const pop = useRef(new Animated.Value(0)).current, burst = useRef(new Animated.Value(0)).current;
  const wave = useRef(new Animated.Value(0)).current, spin = useRef(new Animated.Value(0)).current, fade = useRef(new Animated.Value(0)).current;
  const done = useRef(onDone);
  done.current = onDone;
  const { width } = Dimensions.get('window');
  const particles = useMemo(() => Array.from({ length: show.particles }, (_, i) => {
    const angle = (i / show.particles) * Math.PI * 2 + (i % 2 ? 0.2 : -0.1);
    return { angle, distance: width * (0.28 + (i % 4) * 0.07), sparkle: i % 3 !== 0, size: 14 + (i % 3) * 8 };
  }), [show.particles, width]);

  useEffect(() => {
    if (!gift) return undefined;
    [pop, burst, wave, spin].forEach((v) => v.setValue(0)); fade.setValue(0);
    (tier === 'royal' || tier === 'legendary' ? hapticService.heavyImpact : hapticService.mediumImpact)?.();
    const spinLoop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 6000, easing: Easing.linear, useNativeDriver: true }));
    const main = Animated.sequence([
      Animated.timing(fade, { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.parallel([
        Animated.spring(pop, { toValue: 1, useNativeDriver: true, speed: 7, bounciness: 16 }),
        Animated.timing(wave, { toValue: 1, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(burst, { toValue: 1, duration: 1300, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]),
      Animated.delay(Math.max(300, show.duration - 2300)),
      Animated.timing(fade, { toValue: 0, duration: 420, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]);
    spinLoop.start(); main.start();
    const timer = setTimeout(() => done.current?.(), show.duration);
    return () => { spinLoop.stop(); main.stop(); clearTimeout(timer); };
  }, [gift, tier, show.duration, pop, burst, wave, spin, fade]);

  if (!gift) return null;
  const emoji = emojiOf(gift), artSize = Math.min(200, width * 0.5);
  return <Modal transparent visible animationType="none" statusBarTranslucent onRequestClose={() => done.current?.()}>
    <Animated.View testID="gift-burst" pointerEvents="none" style={[styles.wrap, { backgroundColor: `rgba(0,0,0,${show.dim})`, opacity: fade }]}>
      {show.rays ? <Animated.View style={[styles.center, { opacity: pop, transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }, { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }]}>
        <Rays color={look.frame} size={width * 1.3} />
      </Animated.View> : null}
      <Animated.View style={[styles.ring, { borderColor: look.frame, width: artSize, height: artSize, borderRadius: artSize, opacity: wave.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.9, 0] }), transform: [{ scale: wave.interpolate({ inputRange: [0, 1], outputRange: [0.5, 2.6] }) }] }]} />
      {particles.map((p, i) => <Animated.Text key={i} style={[styles.particle, {
        fontSize: p.size, color: look.sparkle,
        opacity: burst.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 0.9, 0] }),
        transform: [
          { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(p.angle) * p.distance] }) },
          { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(p.angle) * p.distance + 40] }) },
          { scale: burst.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.2, 1.1, 0.7] }) },
          { rotate: burst.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${i % 2 ? 180 : -180}deg`] }) },
        ],
      }]}>{p.sparkle ? '✦' : emoji}</Animated.Text>)}
      <Animated.View style={{ alignItems: 'center', transform: [
        { translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [-60, 0] }) },
        { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.1, 1] }) },
        { rotate: pop.interpolate({ inputRange: [0, 0.6, 1], outputRange: ['-25deg', '8deg', '0deg'] }) },
      ] }}>
        <GiftArt gift={gift} size={artSize} />
      </Animated.View>
      <Animated.View style={{ alignItems: 'center', marginTop: 6, opacity: pop }}>
        {show.badge ? <View style={[styles.badge, { borderColor: look.frame }]}><Text style={[styles.badgeText, { color: look.label }]}>{show.badge}</Text></View> : null}
        <Text style={styles.label}>{`${gift.name} sent!`}</Text>
        {Number.isFinite(gift.priceCredits) ? <Text style={[styles.price, { color: look.label }]}>{`${gift.priceCredits.toLocaleString()} Credits`}</Text> : null}
      </Animated.View>
    </Animated.View>
  </Modal>;
};

const styles = StyleSheet.create({
  wrap: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  center: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', borderWidth: 3 },
  particle: { position: 'absolute' },
  badge: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 3, marginBottom: 8, backgroundColor: 'rgba(0,0,0,0.4)' },
  badgeText: { fontSize: 11, fontWeight: '800', letterSpacing: 2 },
  label: { color: '#FFFFFF', fontSize: 22, fontWeight: '800', textShadowColor: 'rgba(0,0,0,0.7)', textShadowRadius: 8 },
  price: { fontSize: 14, fontWeight: '800', marginTop: 4 },
});

export default GiftBurst;
