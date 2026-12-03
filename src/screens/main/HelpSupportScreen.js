import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, TouchableOpacity, View } from 'react-native';
import { Text, TextInput } from '../../components/ThemedText';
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

  return <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
    <Text style={styles.section}>COMMON QUESTIONS</Text>
    <View style={styles.card}>
      {FAQ.map(([question, answer], index) => <TouchableOpacity key={question} accessibilityRole="button" accessibilityState={{ expanded: open === index }} style={styles.faq} onPress={() => setOpen(open === index ? -1 : index)}>
        <Text style={styles.question}>{question}</Text>
        {open === index && <Text style={styles.answer}>{answer}</Text>}
      </TouchableOpacity>)}
    </View>

    <Text style={styles.section}>SAFETY</Text>
    <TouchableOpacity style={styles.card} accessibilityRole="button" onPress={() => navigation.navigate('CommunityGuidelines')}>
      <Text style={styles.question}>Community rules and safety tips</Text>
      <Text style={styles.answer}>What is allowed on Amira and how to stay safe.</Text>
    </TouchableOpacity>

    <Text style={styles.section}>CONTACT CUSTOMER SERVICE</Text>
    <View style={styles.card}>
      {sent ? <View accessibilityRole="alert">
        <Text style={styles.question}>Thanks, we got your message.</Text>
        <Text style={styles.answer}>Our team replies in your Messages under Notices. For an emergency, contact local emergency services first.</Text>
        <TouchableOpacity onPress={() => setSent(false)}><Text style={styles.link}>Send another message</Text></TouchableOpacity>
      </View> : <>
        <Text style={styles.label}>What is it about?</Text>
        <View style={styles.chips}>
          {SUPPORT_CATEGORIES.map((entry) => <TouchableOpacity key={entry.key} accessibilityRole="radio" accessibilityState={{ selected: category === entry.key }} style={[styles.chip, category === entry.key && styles.chipActive]} onPress={() => setCategory(entry.key)}>
            <Text style={[styles.chipText, category === entry.key && styles.chipTextActive]}>{entry.label}</Text>
          </TouchableOpacity>)}
        </View>
        <Text style={styles.label}>Your message</Text>
        <TextInput accessibilityLabel="Support message" style={styles.input} multiline maxLength={2000} value={message} onChangeText={setMessage} placeholder="Describe what happened. Include dates or the person's Amira ID if it helps." placeholderTextColor={COLORS.textSecondary} />
        <View style={styles.consent}><Text style={styles.consentText}>Our team may look at related account and call records to help</Text><Switch value={consent} onValueChange={setConsent} /></View>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Send to customer service" disabled={sending} style={[styles.button, (problem || sending) && styles.buttonDisabled]} onPress={submit}><Text style={styles.buttonText}>{sending ? 'Sending…' : 'Send'}</Text></TouchableOpacity>
      </>}
    </View>
  </ScrollView>;
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.surfaceAlt, padding: 14 },
  section: { fontSize: 12, fontWeight: '800', color: COLORS.textSecondary, marginTop: 14, marginBottom: 8, marginLeft: 4 },
  card: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 14 },
  faq: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F2F2F4' },
  question: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  answer: { color: COLORS.textSecondary, marginTop: 6, lineHeight: 20 },
  label: { fontWeight: '700', color: COLORS.text, marginBottom: 8, marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 7 },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { color: COLORS.text, fontSize: 13 },
  chipTextActive: { color: 'white', fontWeight: '700' },
  input: { minHeight: 110, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, padding: 12, textAlignVertical: 'top', color: COLORS.text },
  consent: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  consentText: { flex: 1, color: COLORS.textSecondary, fontSize: 12 },
  button: { marginTop: 14, backgroundColor: COLORS.primary, borderRadius: 14, paddingVertical: 13, alignItems: 'center' },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: 'white', fontWeight: '800' },
  link: { color: COLORS.primary, fontWeight: '700', marginTop: 12 },
});

export default HelpSupportScreen;
