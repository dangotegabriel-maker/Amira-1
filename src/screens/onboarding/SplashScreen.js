import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from '../../components/ThemedText';
import { COLORS } from '../../theme/COLORS';

const SplashScreen = () => {
  return (
    <View style={styles.container}>
      <Text style={styles.logo}>AMIRA</Text>
      <Text style={styles.subtitle}>Connect & Match</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logo: {
    fontSize: 48,
    fontWeight: 'bold',
    color: COLORS.white,
    letterSpacing: 4,
  },
  subtitle: {
    fontSize: 16,
    color: COLORS.white,
    marginTop: 10,
    opacity: 0.8,
  },
});

export default SplashScreen;
