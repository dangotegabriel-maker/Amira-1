import { useSessionGuard } from '../../hooks/useSessionGuard';
import { useActionLock } from '../../hooks/useActionLock';
import React, { useState } from 'react';
import { Alert } from 'react-native';
import { User, Users } from 'lucide-react-native';
import { Button, FadeIn, Option } from '../../components/ui';
import SetupFrame from './SetupFrame';
import { useUser } from '../../context/UserContext';

const CHOICES = [['Man', User], ['Woman', User], ['Other', Users]];

const GenderSetupScreen = () => {
  const current = useSessionGuard();
  const runAction = useActionLock(current);
  const [gender, setGender] = useState(null);
  const [loading, setLoading] = useState(false);
  const { user, updateProfile } = useUser();

  const handleContinue = () => runAction('save', async () => {
    // Safety check: Valid selection must exist
    if (!gender) {
      Alert.alert("Selection Required", "Please select your gender to continue.");
      return;
    }

    if (!user?.uid) {
      Alert.alert("Session Error", "User session not found. Please log in again.");
      return;
    }

    setLoading(true);
    try {
      const genderValues = { Woman: 'female', Man: 'male', Other: 'other' };
      const g = genderValues[gender];

      await updateProfile({
        gender: g,
      });

      // Close the loop: RootNavigator will now grant access to Home
    } catch (e) {
      if (current()) Alert.alert("Update Failed", "Failed to save gender preference. Please try again.");
    } finally {
      if (current()) setLoading(false);
    }
  });

  return <SetupFrame step={3} title="I am a…" lead="This helps us show you the right people."
    footer={<Button title="Continue" onPress={handleContinue} disabled={!gender} loading={loading} />}>
    {CHOICES.map(([g, icon], i) => <FadeIn key={g} index={i}><Option icon={icon} title={g} selected={gender === g} onPress={() => !loading && setGender(g)} /></FadeIn>)}
  </SetupFrame>;
};
export default GenderSetupScreen;
