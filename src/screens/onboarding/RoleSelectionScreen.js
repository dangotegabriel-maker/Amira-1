import React, { useState } from 'react';
import { Alert } from 'react-native';
import { Banknote, Heart } from 'lucide-react-native';
import { Button, FadeIn, Option } from '../../components/ui';
import SetupFrame from './SetupFrame';
import { auth, dbService } from '../../services/firebaseService';
import { useUser } from '../../context/UserContext';
import { isProfileActuallyComplete } from '../../models/userModel';

const RoleSelectionScreen = ({ navigation }) => {
  const [saving, setSaving] = useState('');
  const { user, refreshUser } = useUser();

  const selectRole = async (role) => {
    if (role === 'host') {
      navigation.navigate('HostApplication');
      return;
    }
    const currentUser = auth.currentUser;
    if (!currentUser?.uid) {
      Alert.alert('Session Error', 'Please log in again.');
      return;
    }

    setSaving(role);
    try {
      console.log('UID:', currentUser.uid);
      const rolePatch = { role };
      await dbService.updateUserProfile(currentUser.uid, {
        ...rolePatch,
        isProfileComplete: isProfileActuallyComplete({ ...user, ...rolePatch }),
        updatedAt: new Date(),
      });
      await refreshUser();
    } catch (error) {
      console.log('FIRESTORE ERROR:', error);
      Alert.alert('Update Failed', 'Could not save your account type.');
    } finally {
      setSaving('');
    }
  };

  const [choice, setChoice] = useState('consumer');
  return <SetupFrame title="How do you want to use Amira?" lead="You can apply to be a Host later from your profile."
    footer={<Button title="Start" loading={Boolean(saving)} onPress={() => selectRole(choice)} />}>
    <FadeIn index={0}><Option icon={Heart} title="Meet people" sub="Swipe, chat, video call and send gifts." selected={choice === 'consumer'} onPress={() => setChoice('consumer')} style={{ padding: 20 }} /></FadeIn>
    <FadeIn index={1}><Option icon={Banknote} gold title="Earn as a Host" sub="Take paid video calls and receive gifts. Needs ID check." selected={choice === 'host'} onPress={() => setChoice('host')} style={{ padding: 20 }} /></FadeIn>
  </SetupFrame>;
};

export default RoleSelectionScreen;
