import React, { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { ChevronDown, Delete } from 'lucide-react-native';
import { Text } from '../../components/ThemedText';
import { AppHeader, BigTitle, Button, FadeIn, Lead, Pressy, Screen, UI } from '../../components/ui';
import { DEFAULT_COUNTRY } from '../../data/countries';
import CountrySelectorModal from '../../components/CountrySelectorModal';

const GENERIC_ERROR_MESSAGE = 'Something went wrong. Please try again.';
const KEY_ROWS = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['', '0', 'del']];

// Phone number entry with an in-app keypad, as in the Swipe Feed design.
const PhoneLoginScreen = ({ navigation }) => {
  const [phone, setPhone] = useState('');
  const [selectedCountry, setSelectedCountry] = useState(DEFAULT_COUNTRY);
  const [showPicker, setShowPicker] = useState(false);

  const getNationalNumber = () => phone.replace(/\D/g, '').replace(/^0/, '');
  const press = (k) => setPhone((p) => k === 'del' ? p.slice(0, -1) : (p.length < 15 ? p + k : p));
  const formatted = phone.replace(/(\d{2})(\d{0,3})(\d{0,4})(\d*)/, (_m, a, b, c, d) => [a, b, c, d].filter(Boolean).join(' '));

  const handleContinue = async () => {
    const localNumber = getNationalNumber();
    if (localNumber.length < 7) {
      Alert.alert('Try again', GENERIC_ERROR_MESSAGE);
      return;
    }
    Alert.alert(
      'Phone sign-in coming soon',
      'Phone number sign-in is not switched on yet. Go back and log in with your email or Account ID, or create an account with your email.',
    );
  };

  return <View style={{ flex: 1, backgroundColor: UI.bg }}>
    <AppHeader title="" onBack={navigation?.canGoBack?.() ? navigation.goBack : undefined} />
    <Screen scroll={false}>
      <FadeIn>
        <BigTitle>Your phone number</BigTitle>
        <Lead>Phone number sign-in is coming soon. For now, go back and log in with your email or create an account. Your number is never shown to anyone.</Lead>
      </FadeIn>
      <View style={styles.input} accessibilityLabel="Phone number" accessibilityValue={{ text: phone }}>
        <Pressy accessibilityLabel="Choose country" onPress={() => setShowPicker(true)} style={styles.cc}>
          <Text style={styles.ccText}>{selectedCountry.flag} +{selectedCountry.callingCode}</Text>
          <ChevronDown color={UI.mute} size={14} />
        </Pressy>
        <View style={styles.sep} />
        <Text style={[styles.num, !phone && { color: UI.mute }]}>{formatted || 'Phone number'}</Text>
      </View>
      <View style={styles.keys}>
        {KEY_ROWS.map((row, r) => <View key={r} style={styles.keyRow}>
          {row.map((k, i) => k ? <Pressy key={i} accessibilityLabel={k === 'del' ? 'Delete' : k} onPress={() => press(k)} outerStyle={styles.keyOuter} style={styles.key}>
            {k === 'del' ? <Delete color={UI.ink} size={22} /> : <Text style={styles.keyText}>{k}</Text>}
          </Pressy> : <View key={i} style={styles.keyOuter} />)}
        </View>)}
      </View>
      <Button title="Send code" onPress={handleContinue} disabled={getNationalNumber().length < 7} />
    </Screen>
    <CountrySelectorModal visible={showPicker} onClose={() => setShowPicker(false)} onSelect={setSelectedCountry} />
  </View>;
};

const styles = StyleSheet.create({
  input: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 54, borderRadius: 14, borderWidth: 2, borderColor: UI.acc, backgroundColor: UI.sf, paddingHorizontal: 15 },
  cc: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ccText: { color: UI.ink, fontWeight: '700', fontSize: 15 },
  sep: { width: 1, height: 24, backgroundColor: UI.line },
  num: { flex: 1, color: UI.ink, fontWeight: '700', fontSize: 16 },
  keys: { alignSelf: 'stretch', gap: 8, marginTop: 14, marginBottom: 16 },
  keyRow: { flexDirection: 'row', gap: 8 },
  keyOuter: { flex: 1 },
  key: { height: 50, borderRadius: 12, backgroundColor: UI.sf, alignItems: 'center', justifyContent: 'center' },
  keyText: { color: UI.ink, fontSize: 22, fontWeight: '600' },
});

export default PhoneLoginScreen;
