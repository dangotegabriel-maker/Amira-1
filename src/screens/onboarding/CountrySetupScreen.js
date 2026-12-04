import { useSessionGuard } from '../../hooks/useSessionGuard';
import { useActionLock } from '../../hooks/useActionLock';
import React, { useMemo, useState } from 'react';
import { Alert, FlatList, Text as RNText } from 'react-native';
import { Search } from 'lucide-react-native';
import { COUNTRIES, DEFAULT_COUNTRY } from '../../data/countries';
import { useUser } from '../../context/UserContext';
import { Button, Field, Option } from '../../components/ui';
import SetupFrame from './SetupFrame';

// Countries Amira users come from most often are listed first.
const FIRST = ['GH', 'NG', 'KE', 'CI', 'ZA', 'TG'];

const CountrySetupScreen = () => {
  const current = useSessionGuard();
  const runAction = useActionLock(current);
  const { user, updateProfile } = useUser();
  const [selectedCountry, setSelectedCountry] = useState(
    COUNTRIES.find((country) => country.cca2 === user?.countryCode) || DEFAULT_COUNTRY,
  );
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState('');
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q) return COUNTRIES.filter((c) => c.name.toLowerCase().includes(q) || c.callingCode.includes(q.replace('+', '')));
    const top = FIRST.map((code) => COUNTRIES.find((c) => c.cca2 === code)).filter(Boolean);
    return [...top, ...COUNTRIES.filter((c) => !FIRST.includes(c.cca2))];
  }, [query]);

  const handleContinue = () => runAction('save', async () => {
    if (!user?.uid || !selectedCountry) return;
    setSaving(true);
    try {
      await updateProfile({
        countryCode: selectedCountry.cca2,
        countryName: selectedCountry.name,
        updatedAt: new Date(),
      });
    } catch (error) {
      if (current()) Alert.alert('Update Failed', 'Could not save your country. Please try again.');
    } finally {
      if (current()) setSaving(false);
    }
  });

  return <SetupFrame step={4} scroll={false} title="Where are you based?" lead="We use this for your region and payment options."
    footer={<Button title="Continue" onPress={handleContinue} loading={saving} />}>
    <Field icon={Search} placeholder="Search country" value={query} onChangeText={setQuery} accessibilityLabel="Search country" />
    <FlatList data={list} keyExtractor={(c) => c.cca2} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={{ flex: 1 }} initialNumToRender={12}
      renderItem={({ item }) => <Option compact accessibilityLabel={item.name} title={item.name} sub={item.callingCode ? `+${item.callingCode}` : undefined}
        image={<RNText style={{ fontSize: 24 }}>{item.flag}</RNText>} selected={selectedCountry?.cca2 === item.cca2} onPress={() => !saving && setSelectedCountry(item)} />} />
  </SetupFrame>;
};

export default CountrySetupScreen;
