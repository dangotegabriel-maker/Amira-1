import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Ban, Banknote, Flag, Heart, Lock, Scale, ShieldCheck } from 'lucide-react-native';
import { FadeIn, IconTile, Screen } from '../../components/ui';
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

const ICONS = [ShieldCheck, Heart, Ban, Banknote, Lock, Flag, Scale];
const CommunityGuidelinesScreen = () => <Screen>
  <Text style={styles.intro}>Amira is a place for adults to meet and talk safely. These rules apply to everyone, Hosts and members alike.</Text>
  {GUIDELINES.map(([title, body], i) => <FadeIn key={title} index={i}><View style={styles.row}><IconTile icon={ICONS[i] || ShieldCheck} size={38} /><View style={{ flex: 1 }}><Text style={styles.title}>{title}</Text><Text style={styles.body}>{body}</Text></View></View></FadeIn>)}
  <Text style={styles.footer}>In danger right now? Contact local emergency services first, then report the account.</Text>
</Screen>;

const styles = StyleSheet.create({
  intro: { color: COLORS.textSecondary, fontSize: 13.5, lineHeight: 20, marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  body: { color: COLORS.textSecondary, marginTop: 3, lineHeight: 19, fontSize: 13 },
  footer: { color: COLORS.textSecondary, fontSize: 12, marginTop: 14, textAlign: 'center' },
});

export default CommunityGuidelinesScreen;
