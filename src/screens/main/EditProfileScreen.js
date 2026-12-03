import { useActionLock } from '../../hooks/useActionLock';
import {useSessionGuard} from '../../hooks/useSessionGuard';
import React, { useState } from 'react';
import { View, StyleSheet, TouchableOpacity, ScrollView, Alert, ActivityIndicator, Switch } from 'react-native';
import { Text, TextInput } from '../../components/ThemedText';
import { COLORS } from '../../theme/COLORS';
import { ChevronLeft, Camera, Check } from 'lucide-react-native';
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
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <ChevronLeft color={COLORS.text} size={28} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Edit Profile</Text>
        <TouchableOpacity onPress={handleSave} disabled={loading}>
          {loading ? <ActivityIndicator size="small" color={COLORS.primary} /> : <Check color={COLORS.primary} size={28} />}
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} contentContainerStyle={{ paddingBottom: 40 }}>
        <TouchableOpacity style={styles.photoButton} onPress={updatePhoto} disabled={loading}>
          {profilePic ? <Image source={{ uri: profilePic }} style={styles.profilePhoto} /> : <View style={[styles.profilePhoto, styles.photoPlaceholder]}><Camera color={COLORS.primary} size={30} /></View>}
          <Text style={styles.photoText}>Change profile photo</Text>
        </TouchableOpacity>
        <View style={styles.section}>
          <Text style={styles.label}>Display Name</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="Your name"
            placeholderTextColor={COLORS.textSecondary}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Bio</Text>
          <TextInput
            style={[styles.input, styles.bioInput]}
            value={bio}
            onChangeText={setBio}
            placeholder="Tell us about yourself"
            placeholderTextColor={COLORS.textSecondary}
            multiline
            numberOfLines={4}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Main language</Text>
          <View style={styles.chips}>{PROFILE_LANGUAGES.map((item) => <TouchableOpacity key={item} accessibilityRole="button" accessibilityState={{ selected: primaryLanguage === item }} accessibilityLabel={`Main language ${item}`} style={[styles.chip, primaryLanguage === item && styles.chipOn]} onPress={() => { setPrimaryLanguage(item); if (secondLanguage === item) setSecondLanguage(''); }}><Text style={[styles.chipText, primaryLanguage === item && styles.chipTextOn]}>{item}</Text></TouchableOpacity>)}</View>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Second language (optional)</Text>
          <View style={styles.chips}>{PROFILE_LANGUAGES.filter((item) => item !== primaryLanguage).map((item) => <TouchableOpacity key={item} accessibilityRole="button" accessibilityState={{ selected: secondLanguage === item }} accessibilityLabel={`Second language ${item}`} style={[styles.chip, secondLanguage === item && styles.chipOn]} onPress={() => setSecondLanguage(secondLanguage === item ? '' : item)}><Text style={[styles.chipText, secondLanguage === item && styles.chipTextOn]}>{item}</Text></TouchableOpacity>)}</View>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Interests (up to {MAX_INTERESTS})</Text>
          <View style={styles.chips}>{INTERESTS.map((item) => <TouchableOpacity key={item} accessibilityRole="button" accessibilityState={{ selected: interests.includes(item) }} accessibilityLabel={`Interest ${item}`} style={[styles.chip, interests.includes(item) && styles.chipOn]} onPress={() => setInterests((list) => toggle(list, item, MAX_INTERESTS))}><Text style={[styles.chipText, interests.includes(item) && styles.chipTextOn]}>{item}</Text></TouchableOpacity>)}</View>
          <Text style={styles.countryMeta}>{host ? 'Members with the same interests are matched with you more often.' : 'Used to find Hosts who share your interests.'}</Text>
        </View>

        {host ? <View style={[styles.section, styles.switchRow]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchTitle}>Show gifts received</Text>
            <Text style={styles.countryMeta}>Show the gifts you have received on your public profile.</Text>
          </View>
          <Switch accessibilityLabel="Show gifts received" value={showGifts} onValueChange={setShowGifts} trackColor={{ true: COLORS.primary }} />
        </View> : null}

        <View style={styles.section}>
          <Text style={styles.label}>Country</Text>
          <View style={styles.countryButton} accessibilityLabel="Country, read only">
            <Text style={styles.countryButtonText}>{country?.flag} {country?.name || user?.countryCode || 'Unavailable'}</Text>
            <Text style={styles.countryMeta}>Country cannot be changed here.</Text>
          </View>
        </View>
      </ScrollView>

    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.surface },
  header: { height: 100, paddingTop: 40, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: '#EEE' },
  headerTitle: { fontSize: 18, fontWeight: 'bold' },
  content: { padding: 20 },
  photoButton: { alignItems: 'center', marginBottom: 26 }, profilePhoto: { width: 104, height: 104, borderRadius: 52 }, photoPlaceholder: { backgroundColor: COLORS.primarySoft, alignItems: 'center', justifyContent: 'center' }, photoText: { color: COLORS.primary, fontWeight: '800', marginTop: 9 },
  section: { marginBottom: 25 },
  label: { fontSize: 14, color: COLORS.textSecondary, marginBottom: 8, fontWeight: '600' },
  input: { fontSize: 16, borderBottomWidth: 1, borderBottomColor: COLORS.border, paddingVertical: 10, color: COLORS.text },
  bioInput: { height: 100, textAlignVertical: 'top' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 13, height: 34, borderRadius: 17, borderWidth: 1, borderColor: COLORS.border, justifyContent: 'center', backgroundColor: COLORS.surfaceAlt },
  chipOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { color: COLORS.text, fontWeight: '700', fontSize: 13 },
  chipTextOn: { color: '#FFFFFF' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  switchTitle: { color: COLORS.text, fontSize: 16, fontWeight: '700' },
  countryButton: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 14, padding: 15, backgroundColor: COLORS.surfaceAlt },
  countryButtonText: { color: COLORS.text, fontSize: 16, fontWeight: '700' },
  countryMeta: { color: COLORS.textSecondary, marginTop: 4 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 24 },
  countryModal: { maxHeight: 480, backgroundColor: COLORS.surface, borderRadius: 20, overflow: 'hidden' },
  modalTitle: { color: COLORS.text, fontSize: 20, fontWeight: '800', padding: 18 },
  countryOption: { padding: 16, borderTopWidth: 1, borderTopColor: '#EFEFF2' },
});

export default EditProfileScreen;
