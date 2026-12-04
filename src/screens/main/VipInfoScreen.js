import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../components/ThemedText';
import { Check, Crown } from 'lucide-react-native';
import { Button, FadeIn, Gradient, Row, Screen } from '../../components/ui';

const BENEFITS = ['Who Viewed Me identities', 'Access to VIP-only Host content', 'Consumer photo sharing', 'Future discounts on paid messaging and video calls'];
const GOLD = '#FFB547';

export default function VipInfoScreen({ navigation }) {
  return <Screen footer={<Button variant="gold" title="View VIP status" icon={Crown} onPress={() => navigation.navigate('VIPStore')} />}>
    <FadeIn style={styles.hero}>
      <Gradient colors={['#2E2414', '#1A181D']} radius={16} style={StyleSheet.absoluteFill} />
      <Crown color={GOLD} size={40} />
      <Text style={styles.title}>Amira VIP</Text>
      <Text style={styles.intro}>VIP is one Consumer membership offered as fixed 3-day, 7-day, and 30-day durations. It never auto-renews.</Text>
    </FadeIn>
    {BENEFITS.map((item, i) => <FadeIn key={item} index={i + 1}><Row icon={Check} title={item} /></FadeIn>)}
    <Text style={styles.body}>VIP does not provide unlimited messaging or calls, affect Amira Level or discovery, or change Gift pricing.</Text>
    <Text style={styles.unavailable}>VIP purchasing is currently unavailable.</Text>
  </Screen>;
}
const styles = StyleSheet.create({
  hero: { alignItems: 'center', padding: 22, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: '#3A2E18', marginBottom: 10 },
  title: { fontSize: 26, fontWeight: '800', color: GOLD, marginTop: 8 },
  intro: { color: '#D8C9A5', textAlign: 'center', lineHeight: 19, marginTop: 6, fontSize: 13 },
  body: { color: '#98919C', lineHeight: 19, marginTop: 14, fontSize: 13 },
  unavailable: { color: '#98919C', fontWeight: '700', marginTop: 12, fontSize: 13 },
});
