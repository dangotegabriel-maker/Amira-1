import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import { Text } from './ThemedText';
import { stopColorProps } from './ui';
const { giftTier } = require('../../shared/giftCatalog');

// Amira's gift artwork: each gift sits in its own lit "display case": a
// radial glow in the tier colour, a soft floor shadow, a glossy highlight and,
// for the top tiers, a slow float and twinkling sparkles. The look scales
// with price so expensive gifts feel special at a glance.

export const TIER_STYLE = Object.freeze({
  sweet: { glow: ['rgba(255,143,177,0.85)', 'rgba(255,77,122,0.25)', 'rgba(255,77,122,0)'], frame: '#FF4D7A', label: '#FF8FB1', sparkle: '#FFC2D4' },
  luxe: { glow: ['rgba(199,155,255,0.9)', 'rgba(123,63,228,0.28)', 'rgba(123,63,228,0)'], frame: '#A06BFF', label: '#C9A8FF', sparkle: '#E4D2FF' },
  royal: { glow: ['rgba(255,224,138,0.95)', 'rgba(255,181,71,0.3)', 'rgba(255,181,71,0)'], frame: '#FFB547', label: '#FFD27A', sparkle: '#FFF1C2' },
  legendary: { glow: ['rgba(155,243,255,0.95)', 'rgba(255,122,230,0.35)', 'rgba(255,122,230,0)'], frame: '#7AE7FF', label: '#9BF3FF', sparkle: '#FFFFFF' },
});

export const tierOf = (gift) => giftTier(gift?.priceCredits);
export const emojiOf = (gift) => gift?.asset?.kind === 'emoji' && gift.asset.key ? gift.asset.key : '🎁';

let artId = 0;
const useArtId = () => { const id = useRef(null); if (!id.current) { artId += 1; id.current = `gift${artId}`; } return id.current; };

const Sparkle = ({ color, size, style, delay }) => {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.delay(delay),
      Animated.timing(v, { toValue: 1, duration: 650, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: 650, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      Animated.delay(900),
    ]));
    loop.start();
    return () => loop.stop();
  }, [v, delay]);
  return <Animated.Text style={[{ position: 'absolute', color, fontSize: size, opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }, { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '90deg'] }) }] }, style]}>✦</Animated.Text>;
};

const GiftArt = ({ gift, size = 64, animated = true }) => {
  const tier = tierOf(gift), look = TIER_STYLE[tier], id = useArtId();
  const float = useRef(new Animated.Value(0)).current;
  const lively = animated && (tier === 'royal' || tier === 'legendary');
  useEffect(() => {
    if (!lively) return undefined;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(float, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(float, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [float, lively]);
  const emojiSize = Math.round(size * 0.56);
  return <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
    <Svg style={StyleSheet.absoluteFill} width={size} height={size}>
      <Defs>
        <RadialGradient id={`${id}g`} cx="50%" cy="45%" r="50%">
          <Stop offset="0" {...stopColorProps(look.glow[0])} />
          <Stop offset="0.55" {...stopColorProps(look.glow[1])} />
          <Stop offset="1" {...stopColorProps(look.glow[2])} />
        </RadialGradient>
        <RadialGradient id={`${id}s`} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="rgb(0,0,0)" stopOpacity={0.55} />
          <Stop offset="1" stopColor="rgb(0,0,0)" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={size / 2} cy={size * 0.46} rx={size * 0.5} ry={size * 0.46} fill={`url(#${id}g)`} />
      <Ellipse cx={size / 2} cy={size * 0.86} rx={size * 0.3} ry={size * 0.07} fill={`url(#${id}s)`} />
    </Svg>
    <Animated.View style={{ transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.06] }) }] }}>
      <Text style={[styles.emoji, { fontSize: emojiSize, lineHeight: Math.round(emojiSize * 1.2), textShadowColor: look.frame }]}>{emojiOf(gift)}</Text>
    </Animated.View>
    <View pointerEvents="none" style={[styles.gloss, { width: size * 0.42, height: size * 0.16, borderRadius: size, top: size * 0.1, left: size * 0.18 }]} />
    {lively ? <>
      <Sparkle color={look.sparkle} size={Math.max(9, size * 0.16)} delay={0} style={{ top: size * 0.04, right: size * 0.1 }} />
      <Sparkle color={look.sparkle} size={Math.max(7, size * 0.12)} delay={700} style={{ bottom: size * 0.2, left: size * 0.06 }} />
      {tier === 'legendary' ? <Sparkle color={look.label} size={Math.max(8, size * 0.14)} delay={1300} style={{ top: size * 0.32, left: size * 0.02 }} /> : null}
    </> : null}
  </View>;
};

const styles = StyleSheet.create({
  emoji: { textAlign: 'center', textShadowRadius: 12, textShadowOffset: { width: 0, height: 2 } },
  gloss: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.16)', transform: [{ rotate: '-18deg' }] },
});

export default GiftArt;
