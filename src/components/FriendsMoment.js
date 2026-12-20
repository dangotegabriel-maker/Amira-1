import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { Text } from './ThemedText';
import { COLORS } from '../theme/COLORS';

// The one-time "you have become friends" moment, placed where it happened in
// the chat. It scrolls away with the conversation like any other message.
const FriendsMoment = ({ name }) => {
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const animation = Animated.spring(pop, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [pop]);
  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] });
  return (
    <View accessibilityLabel={`You and ${name} have become friends`} style={styles.wrap}>
      <Animated.View style={[styles.halo, { opacity: pop, transform: [{ scale }] }]}>
        <Text style={styles.emoji}>🥰</Text>
      </Animated.View>
      <Text style={styles.title}>You have become friends</Text>
      <Text style={styles.sub}>You and {name} follow each other now. Say hi!</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', marginVertical: 18 },
  halo: { width: 92, height: 92, borderRadius: 46, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.primarySoft, borderWidth: 1, borderColor: 'rgba(255,77,122,0.35)' },
  emoji: { fontSize: 54, lineHeight: 64 },
  title: { color: COLORS.text, fontSize: 17, fontWeight: '800', marginTop: 12 },
  sub: { color: COLORS.textSecondary, fontSize: 13, marginTop: 4, textAlign: 'center', paddingHorizontal: 24 },
});

export default FriendsMoment;
