import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { Video } from 'lucide-react-native';
import { Text } from '../../components/ThemedText';
import { Gradient } from '../../components/ui';
import { COLORS } from '../../theme/COLORS';

// Splash: the gradient camera mark pops in over a soft pink glow.
const SplashScreen = () => {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(v, { toValue: 1, duration: 650, easing: Easing.out(Easing.back(1.6)), useNativeDriver: true }).start(); }, [v]);
  return (
    <View style={styles.container}>
      <Gradient radial colors={['#3A1222', COLORS.background, COLORS.background]} style={StyleSheet.absoluteFill} />
      <Animated.View style={{ alignItems: 'center', opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] }}>
        <Gradient radius={30} style={styles.mark}><Video color="#FFFFFF" fill="#FFFFFF" size={46} /></Gradient>
        <Text style={styles.logo}>amira</Text>
        <Text style={styles.subtitle}>Real people. Face to face.</Text>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background, justifyContent: 'center', alignItems: 'center' },
  mark: { width: 96, height: 96, alignItems: 'center', justifyContent: 'center', marginBottom: 18, shadowColor: COLORS.primary, shadowOpacity: 0.45, shadowRadius: 25, shadowOffset: { width: 0, height: 20 }, elevation: 12 },
  logo: { fontSize: 54, fontWeight: '800', color: COLORS.white, letterSpacing: -1 },
  subtitle: { fontSize: 14, color: '#B9B1BE', marginTop: 8 },
});

export default SplashScreen;
