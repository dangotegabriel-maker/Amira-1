import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../components/ThemedText';
import { COLORS } from '../../theme/COLORS';

// Plain-language rules shown in the app. The binding Terms of Service and
// Privacy Policy still need legal review before public launch.
export const GUIDELINES = [
  ['Adults only', 'Everyone on Amira must be 18 or older. Hosts verify their identity before they can take calls.'],
  ['Respect and consent', 'Be kind. Nobody owes you a call, a reply or anything else, and paying never buys consent. Harassment, threats and hate are removed.'],
  ['No sexual services or explicit content', 'Nudity, sexual acts and offers of sexual services are not allowed in calls, chats, photos or stories.'],
  ['Keep payments on Amira', 'Never send or ask for money by MoMo, bank transfer, gift card or crypto. Asking someone to pay outside the app gets the account suspended.'],
  ['Protect your privacy', "Don't share your phone number, address or other apps early. Calls are not recorded by Amira, and recording others without consent is not allowed."],
  ['Report and block', 'Use Report on any profile, chat or call. Blocking stops all contact both ways. Reports are confidential.'],
  ['Consequences', 'Breaking these rules can lead to content removal, loss of Host status, suspension or a permanent ban. You can appeal through Help & Support.'],
];

const CommunityGuidelinesScreen = () => <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
  <Text style={styles.intro}>Amira is a place for adults to meet and talk safely. These rules apply to everyone, Hosts and members alike.</Text>
  {GUIDELINES.map(([title, body]) => <View key={title} style={styles.card}><Text style={styles.title}>{title}</Text><Text style={styles.body}>{body}</Text></View>)}
  <Text style={styles.footer}>In danger right now? Contact local emergency services first, then report the account.</Text>
</ScrollView>;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.surfaceAlt, padding: 14 },
  intro: { color: COLORS.text, fontSize: 15, lineHeight: 22, marginBottom: 12 },
  card: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 14, marginBottom: 10 },
  title: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  body: { color: COLORS.textSecondary, marginTop: 6, lineHeight: 20 },
  footer: { color: COLORS.textSecondary, fontSize: 12, marginTop: 8, textAlign: 'center' },
});

export default CommunityGuidelinesScreen;
