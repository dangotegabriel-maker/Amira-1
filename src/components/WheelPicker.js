import React, { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';
import { Text } from './ThemedText';
import { COLORS } from '../theme/COLORS';

const ITEM = 40;
const VISIBLE = 5;

// A scroll wheel that snaps to rows. Rows fade and shrink away from the
// centre, like the native date wheel, and it scrolls on the native thread.
const WheelPicker = ({ items, index, onChange, accessibilityLabel, style }) => {
  const scrollY = useRef(new Animated.Value(index * ITEM)).current;
  const ref = useRef(null);
  const last = useRef(index);
  useEffect(() => { const t = setTimeout(() => ref.current?.scrollTo?.({ y: index * ITEM, animated: false }), 0); return () => clearTimeout(t); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (last.current !== index) { last.current = index; ref.current?.scrollTo?.({ y: index * ITEM, animated: true }); }
  }, [index]);
  const settle = (y) => {
    const next = Math.max(0, Math.min(items.length - 1, Math.round(y / ITEM)));
    if (next !== last.current) { last.current = next; onChange?.(next); }
  };
  return <View style={[styles.wrap, style]} accessibilityRole="adjustable" accessibilityLabel={accessibilityLabel} accessibilityValue={{ text: String(items[index]?.label ?? items[index] ?? '') }}
    accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
    onAccessibilityAction={(e) => onChange?.(Math.max(0, Math.min(items.length - 1, index + (e.nativeEvent.actionName === 'increment' ? 1 : -1))))}>
    <View pointerEvents="none" style={styles.band} />
    <Animated.ScrollView ref={ref} showsVerticalScrollIndicator={false} snapToInterval={ITEM} decelerationRate="fast" nestedScrollEnabled
      contentOffset={{ x: 0, y: index * ITEM }} contentContainerStyle={{ paddingVertical: ITEM * 2 }}
      onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })} scrollEventThrottle={16}
      onMomentumScrollEnd={(e) => settle(e.nativeEvent.contentOffset.y)}
      onScrollEndDrag={(e) => { if (Platform.OS === 'web') settle(e.nativeEvent.contentOffset.y); }}>
      {items.map((item, i) => {
        const input = [(i - 2) * ITEM, (i - 1) * ITEM, i * ITEM, (i + 1) * ITEM, (i + 2) * ITEM];
        const opacity = scrollY.interpolate({ inputRange: input, outputRange: [0.25, 0.5, 1, 0.5, 0.25], extrapolate: 'clamp' });
        const scale = scrollY.interpolate({ inputRange: input, outputRange: [0.82, 0.9, 1.12, 0.9, 0.82], extrapolate: 'clamp' });
        return <Animated.View key={String(item.key ?? item)} style={[styles.item, { opacity, transform: [{ scale }] }]}>
          <Text style={[styles.text, i === index && styles.textOn]}>{item.label ?? item}</Text>
        </Animated.View>;
      })}
    </Animated.ScrollView>
  </View>;
};

const styles = StyleSheet.create({
  wrap: { flex: 1, height: ITEM * VISIBLE, overflow: 'hidden' },
  band: { position: 'absolute', left: 0, right: 0, top: ITEM * 2, height: ITEM, borderRadius: 10, backgroundColor: COLORS.primarySoft },
  item: { height: ITEM, alignItems: 'center', justifyContent: 'center' },
  text: { fontSize: 17, fontWeight: '600', color: COLORS.textSecondary },
  textOn: { color: COLORS.text, fontWeight: '800' },
});

export default WheelPicker;
