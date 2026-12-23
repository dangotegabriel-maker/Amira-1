import { useSessionGuard } from '../../hooks/useSessionGuard';
import {AmiraIdentity} from '../../components/AmiraIdentity';
import { useIsFocused } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { Avatar, Button, Card, FadeIn, Gradient, IconTile, Pressy, Row, Screen } from '../../components/ui';
import { Text } from '../../components/ThemedText';
import { ChevronRight, Coins, Crown, Eye, Gift, Headphones, ImagePlus, Images, ListChecks, LogOut, Pencil, Settings, ShieldCheck, Sparkles, Trophy, Users, Video, Wallet } from 'lucide-react-native';
import { COLORS } from '../../theme/COLORS';
import { useUser } from '../../context/UserContext';
import { getCountryByCode } from '../../data/countries';
import { isApprovedHost, isConsumer } from '../../models/userModel';
import { profileViewService } from '../../services/profileViewService';
import { hostApplicationService } from '../../services/hostApplicationService';
import { CREATOR_CARD_COPY, getCreatorCardState } from '../../utils/creatorApplication';
import MemberGoalsCard from '../../components/MemberGoalsCard';
import { memberJourneyService } from '../../services/memberJourneyService';
import { authService } from '../../services/firebaseService';

const MyProfileScreen = ({ navigation }) => {
  const focused = useIsFocused();
  const current=useSessionGuard('',focused);
  const { user, terminateSession } = useUser();
  const [profileViewCount, setProfileViewCount] = useState(null);
  const [applicationStatus, setApplicationStatus] = useState('');
  const country = getCountryByCode(user?.countryCode);
  const approvedHost = isApprovedHost(user);
  const creatorState = getCreatorCardState(user, applicationStatus);
  const creatorCopy = CREATOR_CARD_COPY[creatorState];
  useEffect(() => { if (focused && user?.uid && !approvedHost) profileViewService.getAggregateCount(user.uid).then(value=>{if(current())setProfileViewCount(value);}).catch(() => {if(current())setProfileViewCount(null);}); }, [user?.uid, focused, approvedHost,current]);
  useEffect(() => { if (focused && user?.uid && !approvedHost) hostApplicationService.getApplication().then((application)=>{if(current())setApplicationStatus(application?.status||'');}).catch(()=>{}); }, [user?.uid, focused, approvedHost,current]);

  const [journey, setJourney] = useState(null), [journeyError, setJourneyError] = useState(false), [journeyRetry, setJourneyRetry] = useState(0);
  const member = isConsumer(user);
  useEffect(() => {
    if (!focused || !user?.uid || !member) return;
    setJourneyError(false);
    Promise.resolve(memberJourneyService.get()).then((value) => { if (current()) setJourney(value); }).catch(() => { if (current()) setJourneyError(true); });
  }, [user?.uid, focused, member, journeyRetry, current]);

  const terminateWithFeedback = () => terminateSession().catch(() => Alert.alert('Unable to log out', 'Your account is still signed in. Please try again.'));
  const logout = () => authService.isGuestSession() ? navigation.navigate('SaveLogin', { leaving: true }) : Alert.alert('Log out', 'Are you sure you want to log out?', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Log out', style: 'destructive', onPress: terminateWithFeedback },
  ]);

  const credits = (user?.wallet?.creditBalance || 0).toLocaleString();
  const tiles = approvedHost ? [] : [
    { icon: Wallet, title: 'Wallet', sub: `${credits} Credits`, label: 'Credit history', to: 'Wallet' },
    { icon: Crown, title: 'VIP', sub: 'See benefits', label: 'Amira VIP', to: 'VipInfo', gold: true },
    ...(isConsumer(user) ? [
      { icon: Sparkles, title: 'Level', sub: 'Your level', label: 'My Level', to: 'MyLevel' },
      { icon: ListChecks, title: 'Tasks', sub: 'Daily rewards', label: 'Rewards & Tasks', to: 'Rewards' },
    ] : []),
  ];

  return <Screen top contentStyle={{ paddingBottom: 110 }}>
    <FadeIn style={styles.head}>
      <Pressy accessibilityLabel="Edit Profile" outerStyle={styles.editWrap} style={styles.edit} onPress={() => navigation.navigate('EditProfile')}><Pencil color={COLORS.text} size={18}/></Pressy>
      <Avatar uri={user?.profilePic} name={user?.username || 'A'} size={84} ring={COLORS.primary} />
      <Text style={styles.name} numberOfLines={2}>{user?.username || 'Amira User'}{country?.flag ? ` ${country.flag}` : ''}</Text>
      <Text style={styles.country}>{user?.countryName || country?.name || 'Country not set'}</Text>
      <View style={styles.idPill}><AmiraIdentity own uid={user?.uid} align="center"/></View>
    </FadeIn>

    {!approvedHost && <FadeIn index={1}><Pressy style={styles.balance} onPress={() => navigation.navigate('RechargeHub')} accessibilityLabel={`Credits ${credits}, Recharge`}>
      <Gradient colors={['#2B1720', '#1A181D']} radius={16} style={StyleSheet.absoluteFill} />
      <View style={{ flex: 1 }}><Text style={styles.balanceLabel}>Credits</Text><View style={styles.balanceRow}><Coins color="#FFB547" size={22} /><Text style={styles.balanceValue}>{credits}</Text></View></View>
      <View style={styles.topUp}><Text style={styles.topUpText}>Top up</Text></View>
    </Pressy></FadeIn>}

    {member && <MemberGoalsCard journey={journey} error={journeyError && !journey} onRetry={() => setJourneyRetry((n) => n + 1)} onPress={() => navigation.navigate('MemberJourney')} />}

    {tiles.length ? <FadeIn index={2} style={styles.tiles}>{tiles.map((tile) => <Pressy key={tile.to} accessibilityRole="button" accessibilityLabel={tile.label} onPress={() => navigation.navigate(tile.to)} outerStyle={{ flex: 1 }} style={styles.tile}>
      <IconTile icon={tile.icon} size={40} color={tile.gold ? '#FFB547' : COLORS.primary} bg={tile.gold ? 'rgba(255,181,71,0.14)' : COLORS.primarySoft} />
      <Text style={styles.tileTitle}>{tile.title}</Text><Text style={styles.tileSub} numberOfLines={1}>{tile.sub}</Text>
    </Pressy>)}</FadeIn> : null}

    {approvedHost && <Row icon={Coins} title="Earnings" sub="Earnings and cash-out" onPress={() => navigation.navigate('HostEarnings')} />}
    {approvedHost && <Row icon={Video} title="Call rate" sub={Number.isSafeInteger(user?.hostProfile?.videoRateCredits) ? `${user.hostProfile.videoRateCredits.toLocaleString()} Credits per minute` : 'Set what members pay per minute'} onPress={() => navigation.navigate('HostCallRate')} />}

    {!approvedHost && <FadeIn index={3}><Pressy accessibilityLabel="View Invite and Earn availability" style={styles.invite} onPress={()=>navigation.navigate('InviteEarn')}>
      <Gift color={COLORS.primary} size={20}/><View style={{ flex: 1 }}><Text style={styles.inviteTitle}>Invite & Earn</Text><Text style={styles.inviteText}>Invite friends and earn bonus Credits.</Text></View><ChevronRight color={COLORS.primary} size={18} />
    </Pressy></FadeIn>}

    <FadeIn index={4}>
      <Row icon={Users} title="Contacts" sub="Fans, following and friends" onPress={() => navigation.navigate('Contacts')} />
      {!approvedHost && <Row icon={Eye} title="Who Viewed Me" sub={profileViewCount===null?'Profile views':`${profileViewCount} recent profile viewers`} onPress={() => navigation.navigate('WhoViewedMe')} />}
      <Row icon={Gift} title="Gift history" sub={approvedHost ? "Gifts you've received" : "Gifts you've sent"} onPress={() => navigation.navigate('GiftLedger')} />
      {approvedHost && <Row icon={ImagePlus} title="My gallery" sub="Add, remove and reorder your photos" onPress={() => navigation.navigate('ManageGallery')} />}
      {approvedHost && <Row icon={Images} title="Stories and Moments" sub="Post a story that lasts 24 hours" onPress={() => navigation.navigate('MyStories')} />}
      {approvedHost && <Row icon={Trophy} title="Top supporters" sub="Who sends you the most gifts" onPress={() => navigation.navigate('Leaderboard')} />}
      <Row icon={Settings} title="Settings" sub="Account, privacy, help" onPress={() => navigation.navigate('Settings')} />
      <Row icon={ShieldCheck} title="Safety / Blocked Users" onPress={() => navigation.navigate('BlockedUsers')} />
      <Row icon={Headphones} title="Help / Customer Service" onPress={() => navigation.navigate('HelpSupport')} />
    </FadeIn>

    <FadeIn index={5}><Card style={styles.opportunity}>
      <IconTile icon={Sparkles} size={40} color="#FFFFFF" bg={COLORS.primary} />
      <Text style={styles.opportunityTitle}>{approvedHost ? 'Creator Connect' : creatorCopy.title}</Text>
      <Text style={styles.opportunityText}>{creatorCopy.description}</Text>
      <Button small title={approvedHost ? 'Open Connect' : creatorCopy.cta} disabled={creatorState==='pending'} onPress={()=>approvedHost?navigation.navigate('Connect'):navigation.navigate('HostApplication')} style={{ alignSelf: 'flex-start', marginTop: 12, paddingHorizontal: 18 }} />
    </Card></FadeIn>

    <Row icon={LogOut} title="Log out" danger onPress={logout} right={null} style={{ marginTop: 8 }} />
  </Screen>;
};

const styles = StyleSheet.create({
  // Profile header: a roomy centred card so the avatar, name, country and ID
  // never crowd each other or the first card, even with large phone fonts.
  head: { alignItems: 'center', marginTop: 8, marginBottom: 20, paddingTop: 24, paddingBottom: 20, paddingHorizontal: 20, borderRadius: 20, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  name: { color: COLORS.text, fontSize: 22, fontWeight: '800', marginTop: 14, textAlign: 'center' },
  country: { color: COLORS.textSecondary, marginTop: 4, fontSize: 13.5, textAlign: 'center' },
  idPill: { marginTop: 10, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, backgroundColor: COLORS.background },
  editWrap: { position: 'absolute', top: 12, right: 12, zIndex: 1 },
  edit: { width: 40, height: 40, borderRadius: 12, backgroundColor: COLORS.background, alignItems: 'center', justifyContent: 'center' },
  balance: { marginTop: 0, borderRadius: 16, padding: 16, flexDirection: 'row', alignItems: 'center', overflow: 'hidden', borderWidth: 1, borderColor: COLORS.border },
  balanceLabel: { color: COLORS.textSecondary, fontSize: 12.5, fontWeight: '600' },
  balanceRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  balanceValue: { color: COLORS.text, fontSize: 26, fontWeight: '800' },
  topUp: { backgroundColor: COLORS.primary, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 10 },
  topUpText: { color: '#FFFFFF', fontWeight: '700' },
  tiles: { flexDirection: 'row', gap: 8, marginTop: 12 },
  tile: { backgroundColor: COLORS.surface, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 6, alignItems: 'center' },
  tileTitle: { color: COLORS.text, fontWeight: '700', fontSize: 13, marginTop: 8 },
  tileSub: { color: COLORS.textSecondary, fontSize: 11, marginTop: 2 },
  invite: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12, marginBottom: 4, padding: 14, borderRadius: 16, backgroundColor: COLORS.primarySoft },
  inviteTitle: { fontSize: 14.5, fontWeight: '700', color: COLORS.text },
  inviteText: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  opportunity: { marginTop: 16 },
  opportunityTitle: { color: COLORS.text, fontSize: 17, fontWeight: '800', marginTop: 12 },
  opportunityText: { color: COLORS.textSecondary, lineHeight: 19, marginTop: 4, fontSize: 13 },
});
export default MyProfileScreen;
