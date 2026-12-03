import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, TouchableOpacity, View } from 'react-native';
import { Text } from '../../components/ThemedText';
import { ChevronRight } from 'lucide-react-native';
import { COLORS } from '../../theme/COLORS';
import { useUser } from '../../context/UserContext';
import { useSessionGuard } from '../../hooks/useSessionGuard';
import { useActionLock } from '../../hooks/useActionLock';
import { socialHubService } from '../../services/socialHubService';
import { LANGUAGE_NAMES, chatLanguageFor } from '../../utils/chatLanguages';
import { dbService } from '../../services/firebaseService';
import { isApprovedHost } from '../../models/userModel';

const UnavailableRow = ({ label }) => (
  <View style={[styles.item, styles.disabled]} accessibilityLabel={`${label}, not available yet`} accessibilityState={{ disabled: true }}>
    <View><Text style={styles.itemText}>{label}</Text><Text style={styles.detail}>Not available yet</Text></View>
  </View>
);

const LinkRow = ({ label, detail, onPress, danger }) => (
  <TouchableOpacity accessibilityRole="button" accessibilityLabel={label} style={styles.item} onPress={onPress}>
    <View style={{ flex: 1 }}><Text style={[styles.itemText, danger && styles.danger]}>{label}</Text>{detail ? <Text style={styles.detail}>{detail}</Text> : null}</View>
    <ChevronRight color="#B5B5BC" size={20} />
  </TouchableOpacity>
);

const SettingsScreen = ({ navigation }) => {
  const { terminateSession, user, refreshUser } = useUser();
  const [quiet, setQuiet] = useState(user?.doNotDisturb === true);
  const setDoNotDisturb = (value) => runAction('dnd', async () => {
    setQuiet(value);
    try { await dbService.updateUserProfile(user?.uid, { doNotDisturb: value }); if (current()) refreshUser?.({ recoverOnFailure: true })?.catch?.(() => {}); }
    catch (_) { if (current()) { setQuiet(!value); Alert.alert('Not saved', 'Please try again.'); } }
  });
  const current = useSessionGuard();
  const runAction = useActionLock(current);
  const [deletion, setDeletion] = useState('unknown');
  useEffect(() => {
    let alive = true;
    socialHubService.deletionStatus().then((value) => { if (alive && current()) setDeletion(value?.status === 'pending' ? 'pending' : 'none'); }).catch(() => { if (alive && current()) setDeletion('unknown'); });
    return () => { alive = false; };
  }, [current]);
  const requestDeletion = () => Alert.alert('Delete your account?', 'Our team will close your account within 30 days after settling any balance, earnings or open reports. You can cancel until then. Unused Credits cannot be recovered after deletion.', [
    { text: 'Keep my account', style: 'cancel' },
    { text: 'Request deletion', style: 'destructive', onPress: () => runAction('deletion', async () => {
      try { await socialHubService.requestDeletion(); if (current()) { setDeletion('pending'); Alert.alert('Deletion requested', 'You can cancel this from Settings until your account is closed.'); } }
      catch (_) { if (current()) Alert.alert('Request not sent', 'Please try again.'); }
    }) },
  ]);
  const cancelDeletion = () => runAction('deletion', async () => {
    try { await socialHubService.cancelDeletion(); if (current()) setDeletion('none'); }
    catch (_) { if (current()) Alert.alert('Not cancelled', 'Please try again.'); }
  });
  const logout = () => terminateSession().catch(() => Alert.alert('Unable to log out', 'Your account is still signed in. Please try again.'));
  const handleLogout = () => Alert.alert('Logout', 'Are you sure you want to logout?', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Logout', onPress: logout },
  ]);

  return <ScrollView style={styles.container}>
    <View style={styles.section}><Text style={styles.sectionTitle}>ACCOUNT</Text><View style={styles.itemList}><UnavailableRow label="Update Phone Number" /><LinkRow label="Password" detail={user?.accountId ? `Account ID ${user.accountId}` : 'Change your login password'} onPress={() => navigation.navigate('ChangePassword')} /></View></View>
    <View style={styles.section}><Text style={styles.sectionTitle}>CHAT</Text><View style={styles.itemList}><LinkRow label="Chat language" detail={`${LANGUAGE_NAMES[chatLanguageFor(user)] || 'English'}${user?.autoTranslate === false ? ' · translation off' : ' · translate messages on'}`} onPress={() => navigation.navigate('ChatLanguage')} /></View></View>
    {!isApprovedHost(user) ? <View style={styles.section}><Text style={styles.sectionTitle}>NOTIFICATIONS</Text><View style={styles.itemList}><View style={styles.item}><View style={{ flex: 1 }}><Text style={styles.itemText}>Do not disturb</Text><Text style={styles.detail}>Hosts can't send you video call invites while this is on.</Text></View><Switch accessibilityLabel="Do not disturb" value={quiet} onValueChange={setDoNotDisturb} trackColor={{ true: COLORS.primary }} /></View></View></View> : null}
    <View style={styles.section}><Text style={styles.sectionTitle}>PRIVACY</Text><View style={styles.itemList}><TouchableOpacity accessibilityLabel="Open Blocked Users" style={styles.item} onPress={() => navigation.navigate('BlockedUsers')}><Text style={styles.itemText}>Block List</Text><ChevronRight color="#B5B5BC" size={20} /></TouchableOpacity><LinkRow label="Community rules" detail="What is allowed and how to stay safe" onPress={() => navigation.navigate('CommunityGuidelines')} /><LinkRow label="Terms and Privacy" detail="How Amira works and how your data is used" onPress={() => navigation.navigate('TermsPrivacy')} /></View></View>
    <View style={styles.section}><Text style={styles.sectionTitle}>SUPPORT</Text><View style={styles.itemList}><LinkRow label="Help & Customer Service" detail="FAQ, report a problem, send feedback" onPress={() => navigation.navigate('HelpSupport')} /></View></View>
    <View style={styles.section}><Text style={styles.sectionTitle}>DATA</Text><View style={styles.itemList}>{deletion === 'pending'
      ? <LinkRow label="Cancel account deletion" detail="Deletion requested. Tap to keep your account." onPress={cancelDeletion} />
      : <LinkRow label="Delete account" danger detail={deletion === 'unknown' ? 'Status unavailable right now' : 'Ask us to close your account'} onPress={requestDeletion} />}</View></View>
    <TouchableOpacity accessibilityLabel="Logout" style={styles.logoutBtn} onPress={handleLogout}><Text style={styles.logoutText}>Logout</Text></TouchableOpacity>
  </ScrollView>;
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background }, section: { marginTop: 25 }, sectionTitle: { fontSize: 13, fontWeight: 'bold', color: COLORS.textSecondary, marginLeft: 20, marginBottom: 10 },
  itemList: { backgroundColor: COLORS.surface, borderTopWidth: 1, borderBottomWidth: 1, borderColor: COLORS.border }, item: { minHeight: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: '#F5F5F5' },
  disabled: { opacity: 0.62 }, itemText: { fontSize: 16, color: COLORS.text }, danger: { color: '#E5484D' }, detail: { color: COLORS.textSecondary, fontSize: 12, marginTop: 3 }, logoutBtn: { backgroundColor: COLORS.surface, marginTop: 40, padding: 18, alignItems: 'center', borderTopWidth: 1, borderBottomWidth: 1, borderColor: COLORS.border }, logoutText: { color: '#FF3B30', fontWeight: 'bold', fontSize: 16 },
});

export default SettingsScreen;
