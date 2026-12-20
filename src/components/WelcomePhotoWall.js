import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, StyleSheet, View } from 'react-native';
import { Gradient } from './ui';
import { COLORS } from '../theme/COLORS';

// Illustrative portraits (not real members; the welcome screen says so).
// Each tile also has a warm tone that shows while its photo loads.
const PHOTOS = [
  require('../../assets/welcome/w1.jpg'), require('../../assets/welcome/w2.jpg'), require('../../assets/welcome/w3.jpg'),
  require('../../assets/welcome/w4.jpg'), require('../../assets/welcome/w5.jpg'), require('../../assets/welcome/w6.jpg'),
];
const TONES = [
  ['#F7B2A6', '#C9566F', '#5B2740'], ['#E9C1A0', '#A86A4A', '#3E2419'], ['#C4A2F0', '#7B4FC9', '#2A1B4A'],
  ['#FFC6D6', '#E8577F', '#621C3A'], ['#B8D9F0', '#5C86B8', '#1E2D48'], ['#F3D19A', '#C98A3A', '#4A2E12'],
  ['#D9A48A', '#8F4E3A', '#2E1810'], ['#F5A9C4', '#B23A78', '#3A0F2A'],
];
// Photo numbers per column, arranged so no photo sits next to itself.
const COLUMNS = [[0, 3, 1, 5, 2], [4, 2, 5, 0, 3], [1, 5, 3, 4, 0]];
const START = [-110, -40, -80];
const GAP = 8;

const Tile = ({ photo, width, height }) => <Gradient radial colors={TONES[photo % TONES.length]} radius={18} style={{ width, height, marginBottom: GAP }}>
  <Image source={PHOTOS[photo]} resizeMode="cover" style={{ position: 'absolute', top: 0, left: 0, width, height }} />
</Gradient>;

// Three columns of portrait tiles that drift slowly up and down behind the
// welcome text, fading into the dark background at the bottom.
const WelcomePhotoWall = ({ width, height }) => {
  const drift = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let loop;
    let cancelled = false;
    const start = (reduce) => {
      if (cancelled || reduce) return;
      loop = Animated.loop(Animated.sequence([
        Animated.timing(drift, { toValue: 1, duration: 9000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(drift, { toValue: 0, duration: 9000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]));
      loop.start();
    };
    Promise.resolve(AccessibilityInfo.isReduceMotionEnabled?.()).then(start, () => start(false));
    return () => { cancelled = true; loop?.stop(); };
  }, [drift]);

  const colWidth = (width - GAP * 4) / 3;
  const tileHeight = colWidth * 1.72;
  return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.wall, { height }]}>
    <View style={styles.cols}>
      {COLUMNS.map((tones, c) => <Animated.View key={c} style={{ width: colWidth, marginTop: START[c], transform: [{ translateY: drift.interpolate({ inputRange: [0, 1], outputRange: c === 1 ? [-30, 10] : [0, -40] }) }] }}>
        {tones.map((photo, i) => <Tile key={i} photo={photo} width={colWidth} height={tileHeight} />)}
      </Animated.View>)}
    </View>
    <Gradient angle="v" colors={['rgba(13,12,15,0.05)', 'rgba(13,12,15,0.2)', 'rgba(13,12,15,0.62)', 'rgba(13,12,15,0.94)', COLORS.background]} style={StyleSheet.absoluteFill} />
  </View>;
};

const styles = StyleSheet.create({
  wall: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
  cols: { flexDirection: 'row', gap: GAP, paddingHorizontal: GAP },
});

export default WelcomePhotoWall;
