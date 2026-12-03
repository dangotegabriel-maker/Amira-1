import { useActionLock } from '../../hooks/useActionLock';
import {useSessionGuard} from '../../hooks/useSessionGuard';
import React, { useState } from 'react';
import { View, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { AppHeader, FadeIn, Field, FieldLabel, Pill, Pills, Pressy, Row, Screen, Toggle } from '../../components/ui';
import { Text } from '../../components/ThemedText';
import { COLORS } from '../../theme/COLORS';
import { Camera, Check } from 'lucide-react-native';
import { useUser } from '../../context/UserContext';
import { auth, authService, dbService } from '../../services/firebaseService';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { COUNTRIES } from '../../data/countries';
import { validateUsername } from '../../utils/usernameValidation';
import { mediaService } from '../../services/mediaService';
import { isApprovedHost } from '../../models/userModel';
const {INTERESTS}=require('../../../functions/src/hostDiscoveryDomain');

export const PROFILE_LANGUAGES = ['English', 'French', 'Twi', 'Ewe', 'Ga', 'Hausa', 'Yoruba', 'Igbo', 'Pidgin', 'Swahili', 'Arabic', 'Portuguese', 'Spanish', 'German', 'Italian', 'Chinese'];
const MAX_INTERESTS = 5;
const strings = (value) => (Array.isArray(value) ? value.filter((item) => typeof item === 'string') : []);
const toggle = (list, value, max) => list.includes(value) ? list.filter((item) => item !== value) : list.length >= max ? list : [...list, value];

const EditProfileScreen = ({ navigation }) => {
  const { user, refreshUser } = useUser();
  const current=useSessionGuard();
  const runAction = useActionLock(current);
  const [name, setName] = useState(user?.username || user?.name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const country = COUNTRIES.find((item) => item.cca2 === user?.countryCode);
  const [loading, setLoading] = useState(false);
  const [profilePic, setProfilePic] = useState(user?.profilePic || '');
  const host = isApprovedHost(user);
  const savedLanguages = strings(host ? user?.hostProfile?.languages || user?.languages : user?.languages);
  const [primaryLanguage, setPrimaryLanguage] = useState(savedLanguages[0] || '');
  const [secondLanguage, setSecondLanguage] = useState(savedLanguages[1] || '');
  const [interests, setInterests] = useState(strings(host ? user?.hostProfile?.interests : user?.interests).filter((item) => INTERESTS.includes(item)));
  const [showGifts, setShowGifts] = useState(user?.privacy?.showGiftsReceived !== false);

  const updatePhoto = () => runAction('profile', async () => {
    if(!current())return;
    try {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if(!current())return;
    if (!permission.granted) return Alert.alert('Permission required', 'Media library access is required.');
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, quality: 0.8 });
    if(!current())return;
    if (result.canceled) return;
    setLoading(true);
      const media = await mediaService.uploadUserMedia({ isCurrent: current, asset: result.assets[0], category: 'profile', kind: 'image' });
      if(!current())return;
      await dbService.updateUserProfile(user.uid, { profilePic: media.url, updatedAt: new Date() });
      if(!current())return;
      setProfilePic(media.url);
      if(!current())return;
      try { await refreshUser({ recoverOnFailure: true }); }
      catch (_) { if(current())Alert.alert('Photo saved', 'Your photo was saved. Profile refresh is unavailable; reopen your profile to check it.'); }
      if(!current())return;
    } catch (error) { if(current())Alert.alert('Upload failed', error.message || 'Please try again.'); }
    finally { if(current())setLoading(false); }
  });

  const handleSave = () => runAction('profile', async () => {
    if(!current())return;
    const validation = validateUsername(name);
    if (!validation.isValid) {
      Alert.alert('Check your name', validation.error);
      return;
    }

    setLoading(true);
    try {
      const currentAuthUser = auth.currentUser;

      if (!currentAuthUser?.uid) {
        Alert.alert("Error", "User not authenticated.");
        return;
      }

      await authService.updateUserProfile({ displayName: validation.value });
      if(!current())return;
      const languages = [primaryLanguage, secondLanguage].filter(Boolean).filter((item, index, all) => all.indexOf(item) === index);
      await dbService.updateUserProfile(currentAuthUser.uid, {
        username: validation.value,
        bio,
        languages,
        ...(host ? { hostProfile: { languages, interests }, privacy: { showGiftsReceived: showGifts } } : { interests }),
        updatedAt: new Date(),
      });
      if(!current())return;
      try { await refreshUser({ recoverOnFailure: true }); }
      catch (_) {
        if(current())Alert.alert('Profile saved', 'Your changes were saved. Profile refresh is unavailable; reopen your profile to check them.');
        return;
      }
      if(!current())return;
      Alert.alert("Success", "Profile updated successfully!");
      navigation.goBack();
    } catch (e) {
      if(!current())return;
      console.log('FIRESTORE ERROR:', e?.code || 'unknown');
      Alert.alert("Error", "Failed to update profile.");
    } finally {
      if(current())setLoading(false);
    }
  });

  return (
    <View style={styles.container}>
      <AppHeader title="Edit profile" onBack={() => navigation.goBack()} right={<Pressy accessibilityLabel="Save profile" onPress={handleSave} disabled={loading} style={styles.save}>{loading ? <ActivityIndicator size="small" color={COLORS.primary} /> : <Check color={COLORS.primary} size={22} strokeWidth={3} />}</Pressy>} />
      <Screen>
        <FadeIn><Pressy style={styles.photoButton} onPress={updatePhoto} disabled={loading} accessibilityLabel="Change profile photo">
          <View>
            {profilePic ? <Image source={{ uri: profilePic }} style={styles.profilePhoto} /> : <View style={[styles.profilePhoto, styles.photoPlaceholder]}><Camera color={COLORS.primary} size={30} /></View>}
            <View style={styles.cam}><Camera color="#FFFFFF" size={15} /></View>
          </View>
          <Text style={styles.photoText}>Change profile photo</Text>
        </Pressy></FadeIn>
        <Field label="Display Name" value={name} onChangeText={setName} placeholder="Your name" />
        <Field label="Bio" value={bio} onChangeText={setBio} placeholder="Tell us about yourself" multiline numberOfLines={4} />

        <FieldLabel>Main language</FieldLabel>
        <Pills>{PROFILE_LANGUAGES.map((item) => <Pill key={item} small label={item} active={primaryLanguage === item} accessibilityLabel={`Main language ${item}`} onPress={() => { setPrimaryLanguage(item); if (secondLanguage === item) setSecondLanguage(''); }} />)}</Pills>

        <FieldLabel>Second language (optional)</FieldLabel>
        <Pills>{PROFILE_LANGUAGES.filter((item) => item !== primaryLanguage).map((item) => <Pill key={item} small label={item} active={secondLanguage === item} accessibilityLabel={`Second language ${item}`} onPress={() => setSecondLanguage(secondLanguage === item ? '' : item)} />)}</Pills>

        <FieldLabel>Interests (up to {MAX_INTERESTS})</FieldLabel>
        <Pills>{INTERESTS.map((item) => <Pill key={item} small label={item} active={interests.includes(item)} accessibilityLabel={`Interest ${item}`} onPress={() => setInterests((list) => toggle(list, item, MAX_INTERESTS))} />)}</Pills>
        <Text style={styles.meta}>{host ? 'Members with the same interests are matched with you more often.' : 'Used to find Hosts who share your interests.'}</Text>

        {host ? <Row title="Show gifts received" sub="Show the gifts you have received on your public profile." right={<Toggle accessibilityLabel="Show gifts received" value={showGifts} onValueChange={setShowGifts} />} style={{ marginTop: 10 }} /> : null}

        <FieldLabel>Country</FieldLabel>
        <View style={styles.countryButton} accessibilityLabel="Country, read only">
          <Text style={styles.countryButtonText}>{country?.flag} {country?.name || user?.countryCode || 'Unavailable'}</Text>
          <Text style={styles.meta}>Country cannot be changed here.</Text>
        </View>
      </Screen>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  save: { width: 44, height: 44, borderRadius: 14, backgroundColor: COLORS.surface, alignItems: 'center', justifyContent: 'center' },
  photoButton: { alignItems: 'center', marginBottom: 10 },
  profilePhoto: { width: 104, height: 104, borderRadius: 52 },
  photoPlaceholder: { backgroundColor: COLORS.primarySoft, alignItems: 'center', justifyContent: 'center' },
  cam: { position: 'absolute', right: 2, bottom: 2, width: 30, height: 30, borderRadius: 15, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: COLORS.background },
  photoText: { color: COLORS.primary, fontWeight: '700', marginTop: 9 },
  meta: { color: COLORS.textSecondary, marginTop: 6, fontSize: 12.5 },
  countryButton: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 14, padding: 14, backgroundColor: COLORS.surface },
  countryButtonText: { color: COLORS.text, fontSize: 15, fontWeight: '700' },
});

export default EditProfileScreen;
