import { useActionLock } from '../../hooks/useActionLock';
import { withRouteSafety } from '../../navigation/routeSafety';
import { useSessionGuard } from '../../hooks/useSessionGuard';
import {AmiraIdentity} from '../../components/AmiraIdentity';
import { AmiraLevelBadge } from '../../components/AmiraLevelBadge';
import { levelService } from '../../services/levelService';
import { useIsFocused } from '@react-navigation/native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Image, ScrollView, StyleSheet, Text, TouchableOpacity, Modal, View } from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import { VideoView, useVideoPlayer } from 'expo-video';
import { ChevronLeft, Gift, Heart, MessageCircle, MoreHorizontal, ShieldAlert, UserMinus, UserPlus, Video } from 'lucide-react-native';
import {hostProfileService} from '../../services/hostProfileService';
const {controlledInterests}=require('../../../functions/src/hostDiscoveryDomain');
import { callReviewService } from '../../services/callReviewService';
import { COLORS } from '../../theme/COLORS';
import { useUser } from '../../context/UserContext';
import {hostActivityService} from '../../services/hostActivityService';
import { canFollowProfile, followService } from '../../services/followService';
import { blockService } from '../../services/blockService';
import { reportService } from '../../services/reportService';
import { profileViewService } from '../../services/profileViewService';
import { getCountryByCode } from '../../data/countries';
import { isApprovedHost, isConsumer } from '../../models/userModel';
import ReportUserModal from '../../components/ReportUserModal';
import { startVideoCall } from '../../services/callNavigationService';
import GiftTray from '../../components/GiftTray';
import {giftService} from '../../services/giftService';
import {sponsoredInviteService} from '../../services/sponsoredInviteService';

const IntroVideo = ({ uri }) => {
  const player = useVideoPlayer(uri, (instance) => { instance.loop = true; });
  return <VideoView style={styles.video} player={player} nativeControls contentFit="cover" />;
};

const UserProfileScreen = ({ route, navigation }) => {
  const { user } = useUser();
  const insets=useSafeAreaInsets();
  const [showMore,setShowMore]=useState(false),[heroFailed,setHeroFailed]=useState(false);
  const focused = useIsFocused();
  const [relationshipLabel, setRelationshipLabel] = useState('Follow');
  const userId = route.params?.userId;
  const current = useSessionGuard(userId, focused);
  const runAction = useActionLock(current);
  const [reputation, setReputation] = useState(null);
  useEffect(() => {
    if (!focused || !userId || route.params?.demoHost) return undefined;
    return callReviewService.subscribeReputation(userId, value => { if(current())setReputation(value); }, () => { if(current())setReputation(null); });
  }, [userId, route.params?.demoHost, current]);
  const [host, setHost] = useState(null);
  const socialVersion = useRef(0);
  const [liked,setLiked]=useState(false),[likeBusy,setLikeBusy]=useState(false),[social,setSocial]=useState(null),[socialError,setSocialError]=useState(false);
  const [consumerLevel, setConsumerLevel] = useState(null);
  useEffect(() => {
    setConsumerLevel(null);
    if (!focused || !isApprovedHost(user) || !isConsumer(host) || host?.isDemo) return undefined;
    let active = true;
    levelService.getConsumer(userId).then(value => { if (active && current()) setConsumerLevel(value.level); }).catch(() => {});
    return () => { active = false; };
  }, [focused, user?.uid, user?.hostStatus?.isApproved, host?.uid, host?.hostStatus?.isApproved, userId, current]);
  const [loading, setLoading] = useState(true);
  const [following, setFollowing] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [giftOpen,setGiftOpen]=useState(false),[publicGifts,setPublicGifts]=useState([]);
  const [blockState, setBlockState] = useState({ blockedByMe: false, blocked: false });
  const [inviteBusy,setInviteBusy]=useState(false);
  useEffect(()=>{setLikeBusy(false);setFollowBusy(false);setInviteBusy(false);setReputation(null);setPublicGifts([]);},[current]);

  useEffect(() => {
    if(!userId){setLoading(false);return undefined;}
    if(!focused)return undefined;
    let active=true;setLoading(true);setHost(null);setSocial(null);setSocialError(false);setHeroFailed(false);
    const read=isConsumer(user)?hostProfileService.get(userId):hostActivityService.getConsumer(userId);
    Promise.resolve(read).then(profile=>{if(!active || !current())return;setHost(profile);if(profile.social){setSocial(profile.social);setLiked(profile.social.liked);}})
    .catch(()=>{if(active && current())setHost(null);}).finally(()=>{if(active && current())setLoading(false);});
    return()=>{active=false;};
  }, [userId,focused,user?.uid,user?.hostStatus?.isApproved, current]);
  const refreshSocial=useCallback(async()=>{
    if(!current())return;
    const request=++socialVersion.current;
    try{const profile=await hostProfileService.get(userId);if(!current()||request!==socialVersion.current)return;setSocial(profile.social);setLiked(profile.social.liked);setSocialError(false);}
    catch(e){if(current()&&request===socialVersion.current)setSocialError(true);}
  },[current,userId]);
  useEffect(()=>{
    if(blockState.blocked){socialVersion.current++;setSocial(null);return undefined;}
    if(!focused||!isConsumer(user)||!isApprovedHost(host)||host.uid!==userId)return undefined;
    refreshSocial();
    return()=>{socialVersion.current++;};
  },[focused,user?.hostStatus?.isApproved,host?.uid,host?.hostStatus?.isApproved,userId,following,blockState.followedBy,blockState.blocked,refreshSocial]);
  const toggleLike=()=>runAction('relationship',async()=>{if(!current()||likeBusy||blockState.blocked||!isConsumer(user)||!isApprovedHost(host))return;setLikeBusy(true);try{const value=await hostProfileService.setLiked(userId,!liked);if(!current())return;setLiked(value.liked);await refreshSocial();}catch(e){if(current())Alert.alert('Unable to update Like',e.message);}finally{if(current())setLikeBusy(false);}});
  const hideHost=()=>runAction('relationship',async()=>{if(!current())return;try{await hostProfileService.hide(userId);if(!current())return;navigation.goBack();}catch(e){if(current())Alert.alert('Unable to update discovery',e.message);}});
  const more=()=>setShowMore(true);

  useEffect(()=>{
    if(!focused||loading||!host||host.uid!==userId||host.isDemo||blockState.blocked||user?.uid===userId)return undefined;
    if(!((isConsumer(user)&&isApprovedHost(host))||(isApprovedHost(user)&&isConsumer(host))))return undefined;
    profileViewService.track(userId).catch(()=>console.warn('Profile view could not be recorded.'));
  }, [focused,loading,host?.uid,userId,user?.uid,user?.hostStatus?.isApproved,host?.hostStatus?.isApproved,blockState.blocked, current]);


  useEffect(() => {
    if (!focused || route.params?.demoHost) return undefined;
    return followService.subscribeRelationship(userId, (value) => {
      if(!current())return;
      setFollowing(value.following); setRelationshipLabel(value.label); setBlockState(value);
    }, () => {if(current()){setBlockState({blocked:true});setRelationshipLabel('Follow');}}, current);
  }, [userId, focused, route.params?.demoHost, current]);

  const toggleFollow = () => runAction('relationship', async () => {
    if (!current() || !canFollowProfile(user, host) || blockState.blocked || followBusy) return;
    if (host?.isDemo) return;
    setFollowBusy(true);
    try { const value=following ? await followService.unfollow(userId, current) : await followService.follow(userId, current); if(!current())return;setFollowing(value); if(isConsumer(user)&&isApprovedHost(host))await refreshSocial(); }
    catch (error) { if(current())Alert.alert('Unable to update follow', error.message); }
    finally { if(current())setFollowBusy(false); }
  });

  const block = () => blockState.blockedByMe ? Alert.alert('Unblock user', `Allow ${host?.username} to interact with you again?`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Unblock', onPress: () => runAction('relationship', async () => { if(!current())return;try{await blockService.unblock(userId);if(!current())return; const relationship=await blockService.getRelationship(userId);if(current())setBlockState(relationship);}catch(e){if(current())Alert.alert('Unable to unblock',e.message);} }) },
  ]) : Alert.alert('Block user', `Block ${host?.username}?`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Block', style: 'destructive', onPress: () => runAction('relationship', async () => { if(!current())return;try{await blockService.block(userId);if(!current())return; setBlockState({ blockedByMe: true, blocked: true });setFollowing(false);setLiked(false);setRelationshipLabel('Follow');setSocial(null);}catch(e){if(current())Alert.alert('Unable to block',e.message);} }) },
  ]);

  useEffect(()=>{if(!focused||!userId||!isApprovedHost(host))return;let active=true;giftService.publicHostGifts(userId).then(value=>{if(active && current())setPublicGifts(value.gifts||[]);}).catch(()=>{if(active && current())setPublicGifts([]);});return()=>{active=false;};}, [focused,userId,host?.uid,host?.hostStatus?.isApproved, current]);

  if (loading) return <View style={styles.center}><ActivityIndicator color={COLORS.primary} size="large" /></View>;
  if (!host) return <View style={styles.center}><ShieldAlert color={COLORS.primary} size={42} /><Text style={styles.unavailable}>This profile is unavailable.</Text><TouchableOpacity onPress={() => navigation.goBack()}><Text style={styles.backText}>Go back</Text></TouchableOpacity></View>;

  const approvedHost = isApprovedHost(host);
  const country = getCountryByCode(host.countryCode);
  const gallery = host.hostProfile?.gallery || [];
  const interests=controlledInterests(host.hostProfile?.interests||host.interests);
  const rate=Number.isSafeInteger(host.hostProfile?.videoRateCredits)&&host.hostProfile.videoRateCredits>0?host.hostProfile.videoRateCredits:null;
  const available=!blockState.blocked&&host.hostStatus?.availability==='online'&&rate!==null;
  const message=()=>navigation.navigate('ChatDetail',{userId,name:host.username,...(route.params?.activeCallId?{activeCallId:route.params.activeCallId}:{})},{pop:true});
  const invite=()=>runAction('invite',async()=>{if(!current()||inviteBusy||blockState.blocked)return;setInviteBusy(true);try{const value=await sponsoredInviteService.send(userId,'consumer_profile');if(!current())return;Alert.alert(value.idempotent?'Invite already pending':'Invite sent',`${value.sponsoredSeconds} sponsored connected seconds. The Consumer will review the call terms before accepting.`);}catch(e){if(current())Alert.alert('Unable to invite',e.message);}finally{if(current())setInviteBusy(false);}});
  return <View style={styles.container}>
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        {host.profilePic && !heroFailed ? <Image onError={()=>setHeroFailed(true)} source={{ uri: host.profilePic }} style={styles.heroImage} /> : <View style={[styles.heroImage, styles.placeholder]}><Text style={styles.letter}>{host.username?.[0]}</Text></View>}
        <View style={styles.scrim} />
        <TouchableOpacity accessibilityLabel="Back" style={styles.back} onPress={() => navigation.goBack()}><ChevronLeft color={COLORS.text} size={26} /></TouchableOpacity><TouchableOpacity accessibilityLabel="More" onPress={more} style={styles.moreButton}><MoreHorizontal color={COLORS.text} size={22}/></TouchableOpacity>
        {host.hasActiveStory && <TouchableOpacity style={styles.storyRing} onPress={() => navigation.navigate('StoryViewer', { stories: host.stories || [], userName: host.username })}><Image source={{ uri: host.storyThumbnail || host.profilePic }} style={styles.storyAvatar} /></TouchableOpacity>}
        <View style={styles.heroInfo}><View style={styles.nameRow}><Text style={styles.name}>{host.username}</Text>{!approvedHost&&host.vipActive===true&&<Text style={styles.vipBadge}>VIP</Text>}</View><Text style={styles.meta}>{host.age} · {country?.flag || ''} {host.countryName || country?.name}</Text>{approvedHost && <Text style={styles.availability}>{host.hostStatus?.availability || 'offline'}</Text>}</View>
      </View>

      <AmiraIdentity uid={host.uid} amiraId={host.amiraId}/>
      {consumerLevel !== null && isApprovedHost(user) && isConsumer(host) && <View style={{padding:14}}><AmiraLevelBadge level={consumerLevel}/></View>}
      {approvedHost && <Text style={{ padding: 14, color: COLORS.textSecondary }}>{reputation?reputation.reviewCount>0?`${reputation.averageRating.toFixed(1)} / 5 - ${reputation.reviewCount} call reviews`:'No call reviews yet':'Call reviews unavailable'}</Text>}
      <View style={styles.actions}>
        {canFollowProfile(user, host) && !blockState.blocked && <TouchableOpacity style={[styles.action, following && styles.following]} onPress={toggleFollow} disabled={followBusy}>{following ? <UserMinus color={COLORS.primary} /> : <UserPlus color="white" />}<Text style={[styles.actionText, following && { color: COLORS.primary }]}>{host.isDemo ? (following ? 'Following' : 'Follow') : relationshipLabel}</Text></TouchableOpacity>}
        {!approvedHost&&<TouchableOpacity disabled={blockState.blocked} style={styles.smallAction} onPress={message}><MessageCircle color={COLORS.primary}/><Text style={styles.smallText}>Message</Text></TouchableOpacity>}
        {!approvedHost&&isApprovedHost(user)&&<TouchableOpacity disabled={blockState.blocked||inviteBusy} style={styles.smallAction} onPress={invite}><Video color={COLORS.primary}/><Text style={styles.smallText}>{inviteBusy?'Inviting…':'Invite'}</Text></TouchableOpacity>}
      </View>

      {approvedHost&&<View style={styles.section}><Text style={styles.rate}>{rate===null?'Video rate unavailable':`${rate} Credits/min`}</Text><View style={{flexDirection:'row',justifyContent:'space-around',marginTop:15}}>{[['Followers','followers'],['Following','followingCount'],['Likes','likes']].map(([label,key])=><View key={key} style={{alignItems:'center'}}><Text>{socialError||!social?'Unavailable':social[key]}</Text><Text>{label}</Text></View>)}</View></View>}
      {(host.hostProfile?.bio||host.bio)&&<View style={styles.section}><Text style={styles.sectionTitle}>About</Text><Text style={styles.bio}>{host.hostProfile?.bio||host.bio}</Text></View>}
      {interests.length>0&&<View style={styles.section}><Text style={styles.sectionTitle}>Interests</Text><View style={styles.tags}>{interests.map(tag=><Text key={tag} style={styles.tag}>{tag}</Text>)}</View></View>}
      {gallery.length > 0 && <View style={styles.section}><Text style={styles.sectionTitle}>Gallery</Text><FlatList horizontal data={gallery} keyExtractor={(item, index) => `${item}-${index}`} showsHorizontalScrollIndicator={false} renderItem={({ item }) => <Image source={{ uri: typeof item === 'string' ? item : item.url }} style={styles.galleryImage} />} /></View>}
      {approvedHost && host.hostProfile?.introVideoUrl ? <View style={styles.section}><Text style={styles.sectionTitle}>Introduction</Text><IntroVideo uri={host.hostProfile.introVideoUrl} /></View> : null}
      {approvedHost&&host.moments?.length>0&&<View style={styles.section}><Text style={styles.sectionTitle}>Moments</Text><View style={styles.momentGrid}>{host.moments.slice(0,9).map((item,index)=><TouchableOpacity key={item.id||item.uri} accessibilityLabel={`Open Moment ${index+1}`} style={styles.moment} onPress={()=>navigation.navigate('StoryViewer',{stories:[...host.moments.slice(index),...host.moments.slice(0,index)],userName:host.username,moments:true})}>{item.type==='video'?<View style={[styles.momentImage,styles.momentVideo]}><Video color="white" size={22}/></View>:<Image source={{uri:item.uri}} style={styles.momentImage}/>}</TouchableOpacity>)}</View></View>}
      {approvedHost&&publicGifts.length>0&&<View style={styles.section}><Text style={styles.sectionTitle}>Gifts</Text><View style={styles.tags}>{publicGifts.map(gift=><Text key={gift.giftId} style={styles.tag}>{gift.name} × {gift.count}</Text>)}</View></View>}
    </ScrollView>
    {approvedHost&&isConsumer(user)&&<View style={[styles.bar,{paddingBottom:Math.max(12,insets.bottom)}]}>
    <TouchableOpacity disabled={likeBusy||blockState.blocked} accessibilityLabel={liked?'Unlike Host':'Like Host'} style={[styles.iconAction,liked&&styles.iconActionOn]} onPress={toggleLike}><Heart color={COLORS.primary} fill={liked?COLORS.primary:'transparent'} size={20}/><Text style={styles.iconText}>{liked?'Liked':'Like'}</Text></TouchableOpacity>
    <TouchableOpacity disabled={blockState.blocked} accessibilityLabel="Send a gift" style={styles.iconAction} onPress={()=>setGiftOpen(true)}><Gift color={COLORS.primary} size={20}/><Text style={styles.iconText}>Gift</Text></TouchableOpacity>
    <TouchableOpacity disabled={blockState.blocked} style={styles.chatButton} onPress={message}><MessageCircle color={COLORS.text} size={20}/><Text style={styles.chatText}>Message</Text></TouchableOpacity>
    <TouchableOpacity disabled={!available} style={[styles.callButton,!available&&styles.callDisabled]} onPress={()=>startVideoCall({navigation,isCurrent:current,creator:host})}><Video color="white" size={20}/><Text style={styles.callText} numberOfLines={1}>{rate===null?'Video unavailable':`Video ${rate}/min`}</Text></TouchableOpacity>
    </View>}
    <Modal visible={showMore} transparent animationType="fade" onRequestClose={()=>setShowMore(false)}><View style={{flex:1,justifyContent:'flex-end',backgroundColor:'rgba(0,0,0,.35)'}}><View style={{backgroundColor:'white',padding:20,paddingBottom:Math.max(20,insets.bottom),borderTopLeftRadius:20,borderTopRightRadius:20}}>
    <TouchableOpacity style={styles.safetyAction} onPress={()=>{setShowMore(false);setShowReport(true);}}><Text style={styles.safetyText}>Report</Text></TouchableOpacity>
    <TouchableOpacity style={styles.safetyAction} onPress={()=>{setShowMore(false);block();}}><Text style={styles.safetyText}>{blockState.blockedByMe?'Unblock':'Block'}</Text></TouchableOpacity>
    {approvedHost&&isConsumer(user)&&<TouchableOpacity style={styles.safetyAction} onPress={()=>{setShowMore(false);hideHost();}}><Text style={styles.safetyText}>Not Interested</Text></TouchableOpacity>}
    <TouchableOpacity style={styles.safetyAction} onPress={()=>setShowMore(false)}><Text style={styles.safetyText}>Cancel</Text></TouchableOpacity>
    </View></View></Modal>
    <GiftTray visible={giftOpen} onClose={()=>setGiftOpen(false)} hostUid={userId} source="host_profile"/>
    <ReportUserModal key={userId} targetKey={userId} visible={showReport} onClose={() => setShowReport(false)} userName={host.username} onReport={async (reason, info, requestId) => { if(!current())return;try { await reportService.submit({ requestId, reportedUserId:userId, contextType:'profile', contextId:userId, reason, details:info }); if(current()){Alert.alert('Report received', 'Thank you.');return true;} }catch(_){if(current())Alert.alert('Report not confirmed','Please try again.');return false;} }} />
  </View>;
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background }, content: { paddingBottom: 40 }, center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30, backgroundColor: COLORS.background }, unavailable: { color: COLORS.text, fontSize: 19, fontWeight: '800', textAlign: 'center', marginTop: 15 }, backText: { color: COLORS.primary, fontWeight: '900', marginTop: 14 },
  hero: { height: 460, backgroundColor: '#E9DDE0' }, heroImage: { width: '100%', height: '100%' }, placeholder: { justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.secondarySoft }, letter: { color: COLORS.secondary, fontSize: 70, fontWeight: '900' }, scrim: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 200, backgroundColor: 'rgba(20,14,22,0.35)' }, back: { position: 'absolute', top: 50, left: 16, width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center' }, moreButton: { position: 'absolute', top: 50, right: 16, width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center' }, storyRing:{position:'absolute',bottom:34,right:18,width:58,height:58,borderRadius:29,borderWidth:3,borderColor:COLORS.primary,padding:3,backgroundColor:'white'},storyAvatar:{width:'100%',height:'100%',borderRadius:23}, heroInfo: { position: 'absolute', left: 18, right: 90, bottom: 34 }, nameRow: { flexDirection: 'row', alignItems: 'center', gap: 7 }, name: { color: 'white', fontSize: 28, fontWeight: '900' }, vipBadge:{color:COLORS.plum,backgroundColor:'#FDE68A',fontWeight:'900',paddingHorizontal:8,paddingVertical:3,borderRadius:10,overflow:'hidden'}, meta: { color: 'white', marginTop: 4, fontSize: 15, fontWeight: '600' }, availability: { color: '#86EFAC', fontWeight: '800', textTransform: 'capitalize', marginTop: 4 },
  actions: { flexDirection: 'row', gap: 9, paddingHorizontal: 16, paddingVertical: 10, marginTop: -18, backgroundColor: COLORS.background, borderTopLeftRadius: 24, borderTopRightRadius: 24 }, action: { flex: 1.4, minHeight: 48, borderRadius: 24, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 7 }, following: { backgroundColor: 'white', borderWidth: 1.5, borderColor: COLORS.primary }, actionText: { color: 'white', fontWeight: '800', fontSize: 15 }, smallAction: { flex: 1, minHeight: 48, backgroundColor: 'white', borderRadius: 24, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 }, smallText: { color: COLORS.text, fontSize: 13, fontWeight: '800' },
  bar: { backgroundColor: COLORS.surface, borderTopWidth: 1, borderTopColor: COLORS.divider, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 10 }, iconAction: { width: 52, height: 54, borderRadius: 16, backgroundColor: COLORS.primarySoft, alignItems: 'center', justifyContent: 'center' }, iconActionOn: { borderWidth: 1.5, borderColor: COLORS.primary }, iconText: { color: COLORS.primaryDark, fontSize: 11, fontWeight: '800', marginTop: 2 }, chatButton: { flex: 1, height: 54, borderRadius: 16, backgroundColor: COLORS.background, borderWidth: 1, borderColor: COLORS.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }, chatText: { color: COLORS.text, fontWeight: '800', fontSize: 15 }, callButton: { flex: 1.35, height: 54, borderRadius: 16, backgroundColor: COLORS.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 8 }, callDisabled: { backgroundColor: '#B9AEB4' }, callText: { color: 'white', fontWeight: '800', fontSize: 15, flexShrink: 1 },
  section: { backgroundColor: COLORS.surface, marginHorizontal: 16, marginBottom: 12, borderRadius: 16, padding: 16 }, sectionTitle: { color: COLORS.text, fontSize: 16, fontWeight: '800', marginBottom: 10 }, bio: { color: '#3D3642', lineHeight: 21, fontSize: 14 }, tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, tag: { color: COLORS.text, backgroundColor: COLORS.background, borderWidth: 1, borderColor: COLORS.divider, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, fontWeight: '600', overflow: 'hidden' }, rate: { color: COLORS.text, fontWeight: '800', fontSize: 15 }, galleryImage: { width: 112, height: 140, borderRadius: 12, marginRight: 8 }, momentGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 }, moment: { width: '32%', aspectRatio: 0.8, borderRadius: 10, overflow: 'hidden' }, momentImage: { width: '100%', height: '100%' }, momentVideo: { backgroundColor: COLORS.plum, alignItems: 'center', justifyContent: 'center' }, video: { height: 240, borderRadius: 14, overflow: 'hidden' }, safety: { flexDirection: 'row', marginHorizontal: 14, gap: 10 }, safetyAction: { flex: 1, minHeight: 54, borderRadius: 16, backgroundColor: 'white', flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' }, safetyText: { color: COLORS.textSecondary, fontWeight: '800' },
});
export default withRouteSafety('UserProfile', UserProfileScreen);
