import { useSessionGuard } from '../../hooks/useSessionGuard';
import { useActionLock } from '../../hooks/useActionLock';
import React, { useState } from 'react';
import { Alert } from 'react-native';
import { Check } from 'lucide-react-native';
import { Button, Field, Small } from '../../components/ui';
import SetupFrame from './SetupFrame';
import { useUser } from '../../context/UserContext';
import { auth } from '../../services/firebaseService';
import { validateUsername } from '../../utils/usernameValidation';

const NameSetupScreen = () => {
  const current = useSessionGuard();
  const runAction = useActionLock(current);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const { updateProfile } = useUser();
  const valid = validateUsername(name).isValid;

  const saveName = () => runAction('save', async () => {
    const validation = validateUsername(name);
    if (!validation.isValid) {
      Alert.alert('Check your name', validation.error);
      return;
    }
    const enteredName = validation.value;
    setLoading(true);

    try {
      await updateProfile({
        username: enteredName,
        phone: auth.currentUser?.phoneNumber,
        updatedAt: new Date()
      });
    } catch (error) {
      if (current()) Alert.alert('Unable to save name', error.message || 'Please try again.');
    } finally {
      if (current()) setLoading(false);
    }
  });

  return <SetupFrame step={1} title="What's your name?" lead="This is the name people see on your profile."
    footer={<Button title="Continue" onPress={saveName} disabled={!name.trim()} loading={loading} />}>
    <Field placeholder="Enter your name" value={name} onChangeText={setName} autoFocus maxLength={40} accessibilityLabel="Your name"
      right={valid ? <Check color="#22C55E" size={18} strokeWidth={3} /> : null} />
    <Small>2–40 characters. You can change it later.</Small>
  </SetupFrame>;
};
export default NameSetupScreen;
