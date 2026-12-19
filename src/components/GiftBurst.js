import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Modal, StyleSheet, View } from 'react-native';
import { Text } from './ThemedText';

// Full-screen celebration when a Gift is sent: the gift pops up big, a ring
// of small copies bursts outward, then everything floats up and fades.
const PARTICLES = 10;
const DURATION_MS = 2000;

const GiftBurst = ({ gift, onDone }) => {
  const pop = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!gift) return undefined;
    pop.setValue(0); burst.setValue(0); fade.setValue(1);
    const animation = Animated.sequence([
      Animated.parallel([
        Animated.spring(pop, { toValue: 1, useNativeDriver: true, speed: 9, bounciness: 14 }),
        Animated.timing(burst, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]),
      Animated.delay(450),
      Animated.timing(fade, { toValue: 0, duration: 450, useNativeDriver: true }),
    ]);
    animation.start();
    const timer = setTimeout(() => done.current?.(), DURATION_MS);
    return () => { animation.stop(); clearTimeout(timer); };
  }, [gift, pop, burst, fade]);
  if (!gift) return null;
  const emoji = gift.asset?.kind === 'emoji' && gift.asset.key ? gift.asset.key : '🎁';
  const rise = fade.interpolate({ inputRange: [0, 1], outputRange: [-80, 0] });
  return <Modal transparent visible animationType="none" statusBarTranslucent onRequestClose={() => done.current?.()}>
    <Animated.View testID="gift-burst" pointerEvents="none" style={[styles.wrap, { opacity: fade }]}>
      {Array.from({ length: PARTICLES }, (_, i) => {
        const angle = (i / PARTICLES) * Math.PI * 2, distance = 120 + (i % 3) * 30;
        return <Animated.Text key={i} style={[styles.particle, {
          opacity: burst.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 0] }),
          transform: [
            { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(angle) * distance] }) },
            { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(angle) * distance] }) },
            { scale: burst.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) },
          ],
        }]}>{emoji}</Animated.Text>;
      })}
      <Animated.View style={{ alignItems: 'center', transform: [{ translateY: rise }, { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) }] }}>
        <View style={styles.glow}><Text style={styles.big}>{emoji}</Text></View>
        <Text style={styles.label}>{`${gift.name} sent!`}</Text>
      </Animated.View>
    </Animated.View>
  </Modal>;
};

const styles = StyleSheet.create({
  wrap: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.35)' },
  particle: { position: 'absolute', fontSize: 28 },
  glow: { width: 170, height: 170, borderRadius: 85, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,181,71,0.18)', borderWidth: 2, borderColor: 'rgba(255,181,71,0.55)' },
  big: { fontSize: 96, lineHeight: 116 },
  label: { color: '#FFFFFF', fontSize: 20, fontWeight: '800', marginTop: 14, textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 6 },
});

export default GiftBurst;
