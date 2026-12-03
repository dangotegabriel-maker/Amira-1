import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../components/ThemedText';
import { COLORS } from '../../theme/COLORS';

// A plain-language summary of how Amira handles accounts, payments and data.
// The binding Terms of Service and Privacy Policy still need legal review
// before public launch; this screen must be updated to link to them.
export const TERMS = [
  ['Who can use Amira', 'You must be 18 or older. One person, one account. Hosts are approved by our team before they can take calls.'],
  ['Credits', 'Credits are bought with real money and spent on calls, chats and gifts. Credits are not cash, cannot be withdrawn and are not refunded once used. Bonus Credits have no cash value.'],
  ['VIP', 'VIP is a one-time purchase for a fixed number of days. It does not renew on its own.'],
  ['Host earnings', 'Hosts earn from calls and gifts and can cash out to mobile money once they reach the minimum. Payouts are checked by our team first.'],
  ['Safety', 'Our Community rules apply to everyone. We can remove content, suspend accounts or end calls that break them.'],
];
export const PRIVACY = [
  ['What we keep', 'Your profile, your Amira ID, who you follow, your messages, your call and gift records, and your purchase records.'],
  ['What others see', 'Other people see only your name, photo and the profile details you choose to share. Your email, phone and balance are never shown.'],
  ['Payments', 'Card and mobile money details are handled by our payment partner, Paystack. Amira never sees or stores your card number.'],
  ['Your choices', 'You can block anyone, hide gifts you receive (Hosts), turn on Do not disturb, and ask us to delete your account from Settings.'],
];

const Section = ({ title, items }) => <>
  <Text style={styles.heading}>{title}</Text>
  {items.map(([name, body]) => <View key={name} style={styles.card}><Text style={styles.title}>{name}</Text><Text style={styles.body}>{body}</Text></View>)}
</>;

const TermsPrivacyScreen = () => <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
  <Text style={styles.intro}>The short version of how Amira works and how we look after your information.</Text>
  <Section title="TERMS" items={TERMS} />
  <Section title="PRIVACY" items={PRIVACY} />
  <Text style={styles.footer}>Questions? Contact us from Help & Customer Service.</Text>
</ScrollView>;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.surfaceAlt, padding: 14 },
  intro: { color: COLORS.text, fontSize: 15, lineHeight: 22, marginBottom: 4 },
  heading: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '800', letterSpacing: 0.6, marginTop: 14, marginBottom: 8 },
  card: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 14, marginBottom: 10 },
  title: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  body: { color: COLORS.textSecondary, marginTop: 6, lineHeight: 20 },
  footer: { color: COLORS.textSecondary, fontSize: 12, marginTop: 8, textAlign: 'center' },
});
export default TermsPrivacyScreen;
