import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { Text } from './ThemedText';
import { COLORS } from '../theme/COLORS';

// Explicit 18+ and terms agreement. Sign-in buttons stay blocked until it is ticked.
const TermsConsent = ({ checked, onChange, navigation, highlight }) => {
  const open = (route) => navigation?.navigate?.(route);
  return <View style={[styles.row, highlight && !checked && styles.rowAlert]}>
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel="I am 18 or older and agree to the Terms, Privacy Policy and Community Guidelines"
      accessibilityState={{ checked: Boolean(checked) }}
      hitSlop={10}
      onPress={() => onChange(!checked)}
      style={[styles.box, checked && styles.boxOn]}
    >
      {checked ? <Check color="#FFFFFF" size={15} strokeWidth={3} /> : null}
    </Pressable>
    <Text style={styles.text} onPress={() => onChange(!checked)}>
      I am 18 or older and I agree to the{' '}
      <Text style={styles.link} accessibilityRole="link" onPress={() => open('LegalTerms')}>Terms and Privacy Policy</Text>
      {' '}and the{' '}
      <Text style={styles.link} accessibilityRole="link" onPress={() => open('LegalCommunity')}>Community Guidelines</Text>.
    </Text>
  </View>;
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginTop: 16, padding: 10, borderRadius: 12, borderWidth: 1, borderColor: 'transparent' },
  rowAlert: { borderColor: COLORS.primary },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: COLORS.textSecondary, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  boxOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  text: { flex: 1, fontSize: 12.5, color: COLORS.textSecondary, lineHeight: 18 },
  link: { color: COLORS.text, fontWeight: '700', textDecorationLine: 'underline' },
});

export default TermsConsent;
