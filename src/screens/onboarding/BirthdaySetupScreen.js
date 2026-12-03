import { useSessionGuard } from '../../hooks/useSessionGuard';
import { useActionLock } from '../../hooks/useActionLock';
import React, { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { ShieldCheck } from 'lucide-react-native';
import { Text } from '../../components/ThemedText';
import { Button, Card, UI } from '../../components/ui';
import WheelPicker from '../../components/WheelPicker';
import SetupFrame from './SetupFrame';
import { useUser } from '../../context/UserContext';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const daysIn = (year, month) => new Date(year, month + 1, 0).getDate();

const calculateAge = (birthDate) => {
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) age--;
  return age;
};

const BirthdaySetupScreen = () => {
  const current = useSessionGuard();
  const runAction = useActionLock(current);
  const today = new Date();
  const maximumDate = new Date(today.getFullYear() - 18, today.getMonth(), today.getDate());
  const newestYear = maximumDate.getFullYear();
  const years = Array.from({ length: 103 }, (_, i) => newestYear - 102 + i);
  const [date, setDate] = useState(maximumDate);
  const { user, updateProfile } = useUser();

  const pick = (year, month, day) => {
    const d = Math.min(day, daysIn(year, month));
    let next = new Date(year, month, d);
    if (next > maximumDate) next = maximumDate;
    setDate(next);
  };
  const days = Array.from({ length: daysIn(date.getFullYear(), date.getMonth()) }, (_, i) => String(i + 1));
  const age = calculateAge(date);

  const handleContinue = () => runAction('save', async () => {
    const age = calculateAge(date);

    if (!(date instanceof Date) || Number.isNaN(date.getTime()) || date > today || age > 120) {
      Alert.alert("Invalid Date", "Please enter a valid birthdate.");
      return;
    }

    if (age < 18) {
      Alert.alert("Access Restricted", "You must be at least 18 years old to use Amira.");
      return;
    }

    try {
      if (user?.uid) {
        const dob = date.toISOString().slice(0, 10);
        await updateProfile({ dob, age });
      }
    } catch (error) {
      if (current()) Alert.alert("Error", "Failed to save birthdate. Please try again.");
    }
  });

  return <SetupFrame step={2} title="When's your birthday?" lead="Amira is for adults 18 and over. Only your age is shown."
    footer={<Button title="Continue" onPress={handleContinue} />}>
    <View style={styles.wheels}>
      <WheelPicker accessibilityLabel="Day" items={days} index={date.getDate() - 1} onChange={(i) => pick(date.getFullYear(), date.getMonth(), i + 1)} />
      <WheelPicker accessibilityLabel="Month" items={MONTHS} index={date.getMonth()} onChange={(i) => pick(date.getFullYear(), i, date.getDate())} />
      <WheelPicker accessibilityLabel="Year" items={years.map(String)} index={years.indexOf(date.getFullYear())} onChange={(i) => pick(years[i], date.getMonth(), date.getDate())} />
    </View>
    <Card style={styles.age}>
      <ShieldCheck color="#22C55E" size={20} />
      <View style={{ flex: 1 }}><Text style={styles.ageTitle}>You're {age}</Text><Text style={styles.ageSub}>Your profile shows {age}, never your birth date.</Text></View>
    </Card>
  </SetupFrame>;
};

const styles = StyleSheet.create({
  wheels: { flexDirection: 'row', gap: 8, marginTop: 4, backgroundColor: UI.sf, borderWidth: 1, borderColor: UI.line, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 8 },
  age: { flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: 14 },
  ageTitle: { color: UI.ink, fontWeight: '800', fontSize: 14 },
  ageSub: { color: UI.mute, fontSize: 12, marginTop: 2 },
});

export default BirthdaySetupScreen;
