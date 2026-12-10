import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Mail, Smartphone } from 'lucide-react-native';
import { Text } from '../../components/ThemedText';
import { Button, FadeIn, Gradient, Shade, useInsets } from '../../components/ui';
import { COLORS } from '../../theme/COLORS';

const GoogleMark = ({ color, size }) => <Text style={{ color, fontSize: size, fontWeight: '900' }}>G</Text>;

// Welcome: full-bleed colour with the sign-in choices at thumb height.
const WelcomeScreen = ({ navigation }) => {
  const insets = useInsets();
  return <View style={styles.container}>
    <Gradient angle="v" colors={['#C8838F', '#6E3A47', COLORS.background]} style={StyleSheet.absoluteFill} />
    <Shade from="rgba(0,0,0,0)" to="rgba(0,0,0,0.92)" />
    <FadeIn style={[styles.bottom, { paddingBottom: insets.bottom + 24 }]}>
      <Text style={styles.logo}>amira</Text>
      <Text style={styles.tag}>Face-to-face video chat with real, verified people.</Text>
      <Button icon={Smartphone} title="Continue with phone number" onPress={() => navigation.navigate('PhoneLogin')} />
      <Button icon={GoogleMark} variant="ghost" title="Continue with Google" style={styles.glass} textStyle={{ color: '#FFFFFF' }} onPress={() => navigation.navigate('Login')} />
      <Button icon={Mail} variant="ghost" title="Log in with Amira ID" style={styles.glass} textStyle={{ color: '#FFFFFF' }} onPress={() => navigation.navigate('Login')} />
      <Text style={styles.legal}>18+ only. By continuing you agree to the Terms and Privacy Policy and the Community Guidelines.</Text>
    </FadeIn>
  </View>;
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  bottom: { position: 'absolute', left: 18, right: 18, bottom: 0, gap: 10 },
  logo: { fontSize: 44, fontWeight: '800', color: '#FFFFFF', textAlign: 'center', letterSpacing: -0.5 },
  tag: { textAlign: 'center', color: 'rgba(255,255,255,0.85)', marginBottom: 10, fontSize: 14 },
  glass: { backgroundColor: 'rgba(255,255,255,0.12)', borderColor: 'rgba(255,255,255,0.2)' },
  legal: { fontSize: 11.5, color: 'rgba(255,255,255,0.6)', textAlign: 'center', marginHorizontal: 10, lineHeight: 17 },
});

export default WelcomeScreen;
