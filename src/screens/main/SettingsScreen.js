import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet } from 'react-native';
import { Ban, FileText, Headphones, KeyRound, Languages, LogOut, Moon, ShieldCheck, Trash2, Undo2 } from 'lucide-react-native';
import { Button, Row, Screen, SectionLabel, Toggle } from '../../components/ui';
import { useUser } from '../../context/UserContext';
import { useSessionGuard } from '../../hooks/useSessionGuard';
import { useActionLock } from '../../hooks/useActionLock';
import { socialHubService } from '../../services/socialHubService';
import { LANGUAGE_NAMES, chatLanguageFor } from '../../utils/chatLanguages';
import { authService, dbService } from '../../services/firebaseService';
import { isApprovedHost } from '../../models/userModel';

const LinkRow = ({ icon, label, detail, onPress, danger }) => <Row icon={icon} title={label} sub={detail} onPress={onPress} danger={danger} accessibilityLabel={label} />;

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
  const guest = authService.isGuestSession();
  const handleLogout = () => guest ? navigation.navigate('SaveLogin', { leaving: true }) : Alert.alert('Logout', 'Are you sure you want to logout?', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Logout', onPress: logout },
  ]);

  return <Screen>
    <SectionLabel style={styles.first}>Account</SectionLabel>
    {guest
      ? <LinkRow icon={KeyRound} label="Save your login" detail="Add an email or Google so you can get back to this account" onPress={() => navigation.navigate('SaveLogin')} />
      : <LinkRow icon={KeyRound} label="Password" detail={user?.accountId ? `Account ID ${user.accountId}` : 'Change your login password'} onPress={() => navigation.navigate('ChangePassword')} />}
    <SectionLabel>Chat</SectionLabel>
    <LinkRow icon={Languages} label="Chat language" detail={`${LANGUAGE_NAMES[chatLanguageFor(user)] || 'English'}${user?.autoTranslate === false ? ' · translation off' : ' · translate messages on'}`} onPress={() => navigation.navigate('ChatLanguage')} />
    {!isApprovedHost(user) ? <Row icon={Moon} title="Do not disturb" sub="Hosts can't send you video call invites while this is on." right={<Toggle accessibilityLabel="Do not disturb" value={quiet} onValueChange={setDoNotDisturb} />} /> : null}
    <SectionLabel>Privacy and safety</SectionLabel>
    <Row icon={Ban} title="Block List" sub="People you blocked" accessibilityLabel="Open Blocked Users" onPress={() => navigation.navigate('BlockedUsers')} />
    <LinkRow icon={ShieldCheck} label="Community rules" detail="What is allowed and how to stay safe" onPress={() => navigation.navigate('CommunityGuidelines')} />
    <LinkRow icon={FileText} label="Terms and Privacy" detail="How Amira works and how your data is used" onPress={() => navigation.navigate('TermsPrivacy')} />
    <SectionLabel>Support</SectionLabel>
    <LinkRow icon={Headphones} label="Help & Customer Service" detail="FAQ, report a problem, send feedback" onPress={() => navigation.navigate('HelpSupport')} />
    <SectionLabel>Data</SectionLabel>
    {deletion === 'pending'
      ? <LinkRow icon={Undo2} label="Cancel account deletion" detail="Deletion requested. Tap to keep your account." onPress={cancelDeletion} />
      : <LinkRow icon={Trash2} label="Delete account" danger detail={deletion === 'unknown' ? 'Status unavailable right now' : 'Ask us to close your account'} onPress={requestDeletion} />}
    <Button variant="danger" icon={LogOut} title="Logout" accessibilityLabel="Logout" onPress={handleLogout} style={{ marginTop: 24 }} />
  </Screen>;
};

const styles = StyleSheet.create({ first: { marginTop: 4 } });

export default SettingsScreen;
