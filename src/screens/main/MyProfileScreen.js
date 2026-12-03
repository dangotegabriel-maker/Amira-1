import { useSessionGuard } from '../../hooks/useSessionGuard';
import {AmiraIdentity} from '../../components/AmiraIdentity';
import { useIsFocused } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { Alert, Image, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from '../../components/ThemedText';
import { ChevronRight, Coins, Crown, Eye, Gift, Headphones, Images, LogOut, Pencil, Settings, ShieldCheck, Sparkles, Users } from 'lucide-react-native';
import { COLORS } from '../../theme/COLORS';
import { useUser } from '../../context/UserContext';
import { getCountryByCode } from '../../data/countries';
import { isApprovedHost, isConsumer } from '../../models/userModel';
import { profileViewService } from '../../services/profileViewService';
import { hostApplicationService } from '../../services/hostApplicationService';
import { CREATOR_CARD_COPY, getCreatorCardState } from '../../utils/creatorApplication';

const Row = ({ icon: Icon, label, detail, onPress, destructive = false }) => (
  <TouchableOpacity style={styles.row} onPress={onPress}>
    <View style={[styles.rowIcon, destructive && styles.rowIconDanger]}><Icon color={destructive ? '#B91C1C' : COLORS.primary} size={18} /></View>
    <View style={styles.rowText}><Text style={[styles.rowLabel, destructive && { color: '#DC2626' }]}>{label}</Text>{detail ? <Text style={styles.rowDetail}>{detail}</Text> : null}</View>
    <ChevronRight color="#8A8290" size={18} />
  </TouchableOpacity>
);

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

  const terminateWithFeedback = () => terminateSession().catch(() => Alert.alert('Unable to log out', 'Your account is still signed in. Please try again.'));
  const logout = () => Alert.alert('Log out', 'Are you sure you want to log out?', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Log out', style: 'destructive', onPress: terminateWithFeedback },
  ]);

  return <ScrollView style={styles.container} contentContainerStyle={styles.content}>
    <View style={styles.profileCard}>
      {user?.profilePic ? <Image source={{ uri: user.profilePic }} style={styles.avatar} /> : <View style={[styles.avatar, styles.avatarPlaceholder]}><Text style={styles.avatarLetter}>{user?.username?.slice(0, 1)?.toUpperCase() || 'A'}</Text></View>}
      <View style={styles.identity}>
        <Text style={styles.name} numberOfLines={1}>{user?.username || 'Amira User'}</Text>
        <Text style={styles.country}>{country?.flag || ''} {user?.countryName || country?.name || 'Country not set'}</Text>
        <AmiraIdentity own uid={user?.uid}/>
      </View>
      <TouchableOpacity accessibilityLabel="Edit Profile" style={styles.edit} onPress={() => navigation.navigate('EditProfile')}><Pencil color={COLORS.text} size={18}/></TouchableOpacity>
    </View>

    {!approvedHost && <View style={styles.walletRow}>
      <TouchableOpacity style={styles.creditsCard} onPress={() => navigation.navigate('RechargeHub')} accessibilityLabel={`Credits ${(user?.wallet?.creditBalance || 0).toLocaleString()}, Recharge`}><Text style={styles.creditsLabel}>Credits</Text><View style={styles.balanceRow}><Coins color="white" size={22} /><Text style={styles.balance}>{(user?.wallet?.creditBalance || 0).toLocaleString()}</Text></View><Text style={styles.rechargeText}>Recharge</Text></TouchableOpacity>
      <TouchableOpacity style={styles.vipCard} onPress={() => navigation.navigate('VipInfo')}><Text style={styles.vipLabel}>VIP</Text><Crown color="#FDE68A" size={24} style={{marginTop:10}}/><Text style={styles.vipCta}>See benefits</Text></TouchableOpacity>
    </View>}

    {!approvedHost && <Section title="WALLET"><Row icon={Coins} label="Credit history" detail="Purchases, spending and bonuses" onPress={() => navigation.navigate('Wallet')} /></Section>}
    {approvedHost && <Section title="CREATOR"><Row icon={Coins} label="Earnings" detail="Earnings and cash-out" onPress={() => navigation.navigate('HostEarnings')} /></Section>}

    {isConsumer(user) && <Section title="REWARDS"><Row icon={Sparkles} label="My Level" detail="Your Amira Level" onPress={() => navigation.navigate('MyLevel')} /><Row icon={Gift} label="Rewards & Tasks" detail="Your rewards and Daily Check-In" onPress={() => navigation.navigate('Rewards')} /></Section>}

    <Section title="SOCIAL"><Row icon={Users} label="Contacts" detail="Fans, following and friends" onPress={() => navigation.navigate('Contacts')} /><Row icon={Gift} label="Gift history" detail={approvedHost ? "Gifts you've received" : "Gifts you've sent"} onPress={() => navigation.navigate('GiftLedger')} />{approvedHost && <Row icon={Images} label="Stories and Moments" detail="Post a story that lasts 24 hours" onPress={() => navigation.navigate('MyStories')} />}{approvedHost && <Row icon={Crown} label="Top supporters" detail="Who sends you the most gifts" onPress={() => navigation.navigate('Leaderboard')} />}{!approvedHost && <><Row icon={Eye} label="Who Viewed Me" detail={profileViewCount===null?'Profile views':`${profileViewCount} recent profile viewers`} onPress={() => navigation.navigate('WhoViewedMe')} /><Row icon={Crown} label="Amira VIP" detail="Explore VIP access and benefits" onPress={() => navigation.navigate('VipInfo')} /></>}</Section>

    <View style={styles.opportunity}><View style={styles.opportunityIcon}><Sparkles color="white" size={25}/></View><Text style={styles.opportunityTitle}>{approvedHost ? 'Creator Connect' : creatorCopy.title}</Text><Text style={styles.opportunityText}>{creatorCopy.description}</Text><TouchableOpacity style={styles.opportunityButton} disabled={creatorState==='pending'} onPress={()=>approvedHost?navigation.navigate('Connect'):navigation.navigate('HostApplication')}><Text style={styles.opportunityButtonText}>{approvedHost ? 'Open Connect' : creatorCopy.cta}</Text><ChevronRight color="white" size={18}/></TouchableOpacity></View>

    <View style={styles.invite}><Gift color={COLORS.primary} size={27}/><View style={styles.inviteBody}><Text style={styles.inviteTitle}>Invite & Earn</Text><Text style={styles.inviteText}>Invite friends and earn bonus Credits.</Text></View><TouchableOpacity accessibilityLabel="View Invite and Earn availability" onPress={()=>navigation.navigate('InviteEarn')}><Text style={styles.inviteCta}>Learn More</Text></TouchableOpacity></View>

    <Section title="ACCOUNT & SUPPORT">
      <Row icon={Settings} label="Settings" onPress={() => navigation.navigate('Settings')} />
      <Row icon={ShieldCheck} label="Safety / Blocked Users" onPress={() => navigation.navigate('BlockedUsers')} />
      <Row icon={Headphones} label="Help / Customer Service" onPress={() => navigation.navigate('HelpSupport')} />
      <Row icon={LogOut} label="Log out" destructive onPress={logout} />
    </Section>
  </ScrollView>;
};

const Section = ({ title, children }) => <View style={styles.section}><Text style={styles.sectionTitle}>{title}</Text><View style={styles.sectionCard}>{children}</View></View>;
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background }, content: { paddingBottom: 110 }, profileCard: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingTop: 60, paddingBottom: 8, paddingHorizontal: 16 }, avatar: { width: 72, height: 72, borderRadius: 36 }, avatarPlaceholder: { backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center' }, avatarLetter: { color: 'white', fontSize: 30, fontWeight: '900' }, identity: { flex: 1, minWidth: 0 }, name: { color: COLORS.text, fontSize: 21, fontWeight: '900' }, country: { color: COLORS.textSecondary, marginTop: 2, fontSize: 13 }, edit: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.surface, alignItems: 'center', justifyContent: 'center' }, editText: { color: COLORS.text, fontWeight: '800' },
  walletRow: { flexDirection: 'row', gap: 10, marginHorizontal: 16, marginTop: 12 }, creditsCard: { flex: 1, backgroundColor: COLORS.primary, borderRadius: 16, padding: 14 }, creditsLabel: { color: 'white', fontWeight: '700', fontSize: 13, opacity: 0.92 }, balanceRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 6 }, balance: { color: 'white', fontSize: 24, fontWeight: '900' }, rechargeText: { color: 'white', fontWeight: '800', fontSize: 12 }, vipCard: { flex: 1, backgroundColor: COLORS.plum, borderRadius: 16, padding: 14 }, vipLabel: { color: 'white', fontWeight: '700', fontSize: 13, opacity: 0.85 }, vipCta: { color: '#C9BCFF', fontWeight: '800', fontSize: 12, marginTop: 8 }, recharge: {},
  section: { marginHorizontal: 16, marginTop: 16 }, sectionTitle: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '800', marginLeft: 4, marginBottom: 6, letterSpacing: 0.6 }, sectionCard: { backgroundColor: COLORS.surface, borderRadius: 16, overflow: 'hidden' }, row: { minHeight: 58, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.divider }, rowIcon: { width: 32, height: 32, borderRadius: 10, backgroundColor: COLORS.primarySoft, alignItems: 'center', justifyContent: 'center' }, rowIconDanger: { backgroundColor: COLORS.surfaceAlt }, rowText: { flex: 1 }, rowLabel: { color: COLORS.text, fontSize: 15, fontWeight: '700' }, rowDetail: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },
  opportunity:{marginHorizontal:16,marginTop:18,borderRadius:18,padding:18,backgroundColor:COLORS.plum},opportunityIcon:{width:42,height:42,borderRadius:14,backgroundColor:COLORS.primary,alignItems:'center',justifyContent:'center'},opportunityTitle:{color:'white',fontSize:19,fontWeight:'900',marginTop:12},opportunityText:{color:COLORS.textSecondary,lineHeight:20,marginTop:6},opportunityButton:{alignSelf:'flex-start',minHeight:44,borderRadius:22,backgroundColor:COLORS.primary,paddingHorizontal:17,marginTop:14,flexDirection:'row',alignItems:'center',gap:4},opportunityButtonText:{color:'white',fontWeight:'800'},invite:{marginHorizontal:16,marginTop:14,backgroundColor:COLORS.surface,borderRadius:16,padding:16,flexDirection:'row',alignItems:'center',gap:12},inviteBody:{flex:1},inviteTitle:{fontSize:16,fontWeight:'800',color:COLORS.text},inviteText:{fontSize:12,color:COLORS.textSecondary,lineHeight:17,marginTop:3},inviteCta:{color:COLORS.primary,fontWeight:'800',fontSize:13},
});
export default MyProfileScreen;
