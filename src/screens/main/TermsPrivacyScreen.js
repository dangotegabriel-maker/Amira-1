import React from 'react';
import { StyleSheet } from 'react-native';
import { Card, FadeIn, Screen, SectionLabel } from '../../components/ui';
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
  <SectionLabel>{title}</SectionLabel>
  {items.map(([name, body], i) => <FadeIn key={name} index={i}><Card style={styles.card}><Text style={styles.title}>{name}</Text><Text style={styles.body}>{body}</Text></Card></FadeIn>)}
</>;

const TermsPrivacyScreen = () => <Screen>
  <Text style={styles.intro}>The short version of how Amira works and how we look after your information.</Text>
  <Section title="Terms" items={TERMS} />
  <Section title="Privacy" items={PRIVACY} />
  <Text style={styles.footer}>Questions? Contact us from Help & Customer Service.</Text>
</Screen>;

const styles = StyleSheet.create({
  intro: { color: COLORS.textSecondary, fontSize: 13.5, lineHeight: 20 },
  card: { marginBottom: 8 },
  title: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  body: { color: COLORS.textSecondary, marginTop: 4, lineHeight: 19, fontSize: 13 },
  footer: { color: COLORS.textSecondary, fontSize: 12, marginTop: 10, textAlign: 'center' },
});
export default TermsPrivacyScreen;
