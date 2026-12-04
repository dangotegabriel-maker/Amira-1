import React, { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { ChevronDown, HelpCircle, ShieldCheck } from 'lucide-react-native';
import { Text } from '../../components/ThemedText';
import { Button, Card, FadeIn, Field, IconTile, Pill, Pills, Pressy, Row, Screen, SectionLabel, Toggle } from '../../components/ui';
import { COLORS } from '../../theme/COLORS';
import { useSessionGuard } from '../../hooks/useSessionGuard';
import { useActionLock } from '../../hooks/useActionLock';
import { SUPPORT_CATEGORIES, supportService, validateTicket } from '../../services/supportService';

export const FAQ = [
  ['How are video calls charged?', 'The per-minute price is shown on the Host profile and before you start. Ringing time is never charged, and you can end a call at any time.'],
  ['What is a Chat Pass?', 'A Chat Pass opens a conversation with a Host for 24 hours. Chat between Friends (you follow each other) is free.'],
  ['How do I become a Host?', 'Open Profile, then Earn as Creator. Your application and verification photos are reviewed before you can go live or take calls.'],
  ['Someone asked me to pay outside Amira', 'Do not send money by MoMo, bank transfer or gift card. Report the person from the chat menu. Amira staff will never ask you to pay outside the app.'],
  ['How do I block or report someone?', 'Open the chat or profile, tap the menu, then choose Block or Report. Blocking stops all contact both ways.'],
];

const HelpSupportScreen = ({ navigation }) => {
  const current = useSessionGuard();
  const runAction = useActionLock(current);
  const [open, setOpen] = useState(-1);
  const [category, setCategory] = useState('');
  const [message, setMessage] = useState('');
  const [consent, setConsent] = useState(true);
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const problem = validateTicket({ category, message });

  const submit = () => runAction('ticket', async () => {
    if (problem) { Alert.alert('Almost there', problem); return; }
    setSending(true);
    try {
      await supportService.submit({ category, message, contactConsent: consent });
      if (!current()) return;
      setSent(true); setMessage(''); setCategory('');
    } catch (_) {
      if (current()) Alert.alert('Message not sent', 'Please check your connection and try again.');
    } finally {
      if (current()) setSending(false);
    }
  });

  return <Screen>
    <SectionLabel style={{ marginTop: 4 }}>Common questions</SectionLabel>
    {FAQ.map(([question, answer], index) => <FadeIn key={question} index={index}><Pressy accessibilityRole="button" accessibilityState={{ expanded: open === index }} style={styles.faq} onPress={() => setOpen(open === index ? -1 : index)}>
      <IconTile icon={HelpCircle} size={38} />
      <View style={{ flex: 1 }}>
        <Text style={styles.question}>{question}</Text>
        {open === index && <Text style={styles.answer}>{answer}</Text>}
      </View>
      <ChevronDown color={COLORS.textSecondary} size={18} style={{ transform: [{ rotate: open === index ? '180deg' : '0deg' }] }} />
    </Pressy></FadeIn>)}

    <SectionLabel>Safety</SectionLabel>
    <Row icon={ShieldCheck} title="Community rules and safety tips" sub="What is allowed on Amira and how to stay safe." onPress={() => navigation.navigate('CommunityGuidelines')} />

    <SectionLabel>Contact us</SectionLabel>
    {sent ? <Card accessibilityRole="alert">
      <Text style={styles.question}>Thanks, we got your message.</Text>
      <Text style={styles.answer}>Our team replies in your Messages under Notices. For an emergency, contact local emergency services first.</Text>
      <Pressy onPress={() => setSent(false)}><Text style={styles.link}>Send another message</Text></Pressy>
    </Card> : <>
      <Pills>{SUPPORT_CATEGORIES.map((entry) => <Pill key={entry.key} small label={entry.label} active={category === entry.key} onPress={() => setCategory(entry.key)} />)}</Pills>
      <View style={{ height: 10 }} />
      <Field accessibilityLabel="Support message" multiline maxLength={2000} value={message} onChangeText={setMessage} placeholder="Tell us what happened. Include dates or the person's Amira ID if it helps." />
      <Row title="Let our team check related records" sub="Our team may look at related account and call records to help" right={<Toggle accessibilityLabel="Allow record check" value={consent} onValueChange={setConsent} />} style={{ borderBottomWidth: 0 }} />
      <Button title={sending ? 'Sending…' : 'Send'} accessibilityLabel="Send to customer service" disabled={sending} onPress={submit} style={problem ? { opacity: 0.5 } : null} />
    </>}
  </Screen>;
};

const styles = StyleSheet.create({
  faq: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  question: { fontSize: 14.5, fontWeight: '700', color: COLORS.text },
  answer: { color: COLORS.textSecondary, marginTop: 5, lineHeight: 19, fontSize: 13 },
  link: { color: COLORS.primary, fontWeight: '700', marginTop: 12 },
});

export default HelpSupportScreen;
