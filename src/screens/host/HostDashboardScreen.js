import { useSessionGuard } from '../../hooks/useSessionGuard';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Dimensions, FlatList, Image, StyleSheet, Switch, View } from 'react-native';
import { Button, FadeIn, Gradient, Pressy, Shade, useInsets } from '../../components/ui';
import { Text } from '../../components/ThemedText';
import { useIsFocused } from '@react-navigation/native';
import {hostConnectService} from '../../services/hostConnectService';
import { COLORS } from '../../theme/COLORS';
import { Camera, MessageCircle, UserRound } from 'lucide-react-native';
import FeedRail, { RailAvatar, RailButton } from '../../components/FeedRail';

import { useUser } from '../../context/UserContext';
import { isApprovedHost } from '../../models/userModel';
import { discoveryService } from '../../services/discoveryService';
import { getCountryByCode } from '../../data/countries';
import { mediaUploadsEnabled } from '../../config/mediaUploads';
import HostGoalsRings from '../../components/HostGoalsRings';
import { LevelUpCard } from './HostJourneyScreen';
import { hostJourneyService } from '../../services/hostJourneyService';

// One full-screen page per person, like the Member feed.
const ConsumerPage=({consumer,navigation,height})=>{
  const [failed,setFailed]=useState(false);
  useEffect(()=>setFailed(false),[consumer.uid,consumer.profilePic]);
  const country = getCountryByCode(consumer.countryCode);
  const details = [consumer.age, [country?.flag, country?.name].filter(Boolean).join(' ')].filter(Boolean).join(' / ');
  const interests = Array.isArray(consumer.interests) ? consumer.interests.filter((item) => typeof item === 'string') : [];
  const open=()=>navigation.navigate('UserProfile', { userId: consumer.uid });
  return <View style={[styles.page,{height}]}>
    {consumer.profilePic&&!failed ? <Image onError={()=>setFailed(true)} source={{ uri: consumer.profilePic }} style={StyleSheet.absoluteFill} resizeMode="cover"/> : <View style={[StyleSheet.absoluteFill, styles.placeholder]}><Text style={styles.initial}>{consumer.username?.slice(0, 1)?.toUpperCase() || ''}</Text></View>}
    <View pointerEvents="none" style={StyleSheet.absoluteFill}><Shade from="rgba(0,0,0,0)" to="rgba(0,0,0,0.85)" /></View>
    <View pointerEvents="none" style={styles.shadeTop}><Gradient angle="v" colors={['rgba(0,0,0,0.55)','rgba(0,0,0,0)']} style={StyleSheet.absoluteFill} /></View>
    <FeedRail style={{bottom:40}}>
      <RailAvatar uri={consumer.profilePic} onPress={open} accessibilityLabel={`Open ${consumer.username} profile`}/>
      <RailButton tone="plain" label="Profile" accessibilityLabel={`View ${consumer.username}`} onPress={open} icon={<UserRound color="#FFFFFF" size={28}/>}/>
      <RailButton tone="plain" label="Chat" accessibilityLabel={`Message ${consumer.username}`} onPress={()=>navigation.navigate('ChatDetail',{userId:consumer.uid,name:consumer.username})} icon={<MessageCircle color="#FFFFFF" fill="#FFFFFF" size={28}/>}/>
    </FeedRail>
    <Pressy scaleTo={0.99} style={styles.caption} onPress={open}>
      <Text numberOfLines={1} style={styles.name}>{consumer.username}</Text>
      {!!details && <Text numberOfLines={2} style={styles.meta}>{details}</Text>}
      {(consumer.bio || interests.length > 0) && <Text numberOfLines={2} style={styles.bio}>{consumer.bio || interests.slice(0, 2).join(' / ')}</Text>}
    </Pressy>
  </View>;
};

const HostDashboardScreen = ({ navigation }) => {
  const { user } = useUser();
  const [updating, setUpdating] = useState(false);
  const [consumers, setConsumers] = useState([]);
  const [loadingConsumers, setLoadingConsumers] = useState(true);
  const [consumerError, setConsumerError] = useState('');
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [discoveryTab, setDiscoveryTab] = useState('For You');
  const [height, setHeight] = useState(Dimensions.get('window').height);
  const [status,setStatus]=useState(null),[statusError,setStatusError]=useState(false),[today,setToday]=useState(null),[todayError,setTodayError]=useState(false);
  const [journey,setJourney]=useState(null),[journeyError,setJourneyError]=useState(false);
  const toggleLock=useRef(false), statusVersion=useRef(0);
  const uploadsEnabled=mediaUploadsEnabled();
  const isFocused = useIsFocused();
  const current = useSessionGuard('', isFocused);
  const insets = useInsets();
  useEffect(() => { setUpdating(false); }, [current]);
  const approvedHost = isApprovedHost(user);

  useEffect(() => {
    if (!approvedHost || !user?.uid || !isFocused) return undefined;
    let cancelled = false;
    setLoadingConsumers(true);
    setConsumerError('');
    setConsumers([]);
    const loadConsumers = discoveryTab === 'Following'
      ? discoveryService.getFollowingConsumers : discoveryService.getConsumersForHosts;
    loadConsumers(user.uid)
      .then((profiles) => { if (!cancelled && current()) setConsumers(profiles); })
      .catch(() => {
        if (!cancelled && current()) {
          setConsumers([]);
          setConsumerError('Could not load people right now. Please try again.');
        }
      })
      .finally(() => { if (!cancelled && current()) setLoadingConsumers(false); });
    return () => { cancelled = true; };
  }, [user?.uid, approvedHost, refreshVersion, discoveryTab, isFocused, current]);

  useEffect(()=>{
    if(!approvedHost||!isFocused)return undefined;
    const request=++statusVersion.current;let active=true;setStatus(null);setStatusError(false);setToday(null);setTodayError(false);
    hostConnectService.availability().then(value=>{if(current()&&request===statusVersion.current)setStatus(value);}).catch(()=>{if(current()&&request===statusVersion.current)setStatusError(true);});
    hostConnectService.today().then(value=>{if(active && current())setToday(value);}).catch(()=>{if(active && current())setTodayError(true);});
    return()=>{active=false;statusVersion.current++;};
  }, [user?.uid,approvedHost,isFocused,refreshVersion,user?.hostStatus?.availability, current]);
  // Today's goals: rings for online time, calls and replies, plus streak, week and level.
  useEffect(()=>{
    if(!approvedHost||!isFocused)return undefined;let active=true;setJourneyError(false);
    hostJourneyService.get().then(value=>{if(active&&current())setJourney(value);}).catch(()=>{if(active&&current())setJourneyError(true);});
    return()=>{active=false;};
  },[user?.uid,approvedHost,isFocused,refreshVersion,user?.hostStatus?.availability,current]);
  const closeLevelUp=()=>{setJourney(j=>j?{...j,levelUp:null}:j);hostJourneyService.acknowledgeLevelUp().catch(()=>{});};
  const availability=user?.hostStatus?.availability==='busy'?'busy':status?.availability;

  const updateOnlineStatus=async online=>{
    if(!current()||!approvedHost||toggleLock.current||!status?.canToggle||availability==='busy')return;
    toggleLock.current=true;setUpdating(true);const request=++statusVersion.current;
    try{const value=await hostConnectService.setAvailability(online?'online':'offline');if(current()&&request===statusVersion.current)setStatus(value);}
    catch(error){if(current()&&request===statusVersion.current){setStatus(null);setStatusError(false);}if(!current())return;Alert.alert('Update failed',error.message||'Could not change availability.');try{const value=await hostConnectService.availability();if(current()&&request===statusVersion.current)setStatus(value);}catch(e){if(current()&&request===statusVersion.current)setStatusError(true);}}
    finally{toggleLock.current=false;if(current())setUpdating(false);}
  };
  if(!approvedHost)return null;
  const refresh = () => setRefreshVersion((value) => value + 1);


  const statusText=statusError?'Availability unavailable':availability==='busy'?'Busy on a Call':availability==='online'?'Online':availability==='offline'?'Offline':status?'Availability unavailable':'Loading availability...';
  const empty=<View style={styles.center}>
    {loadingConsumers ? <ActivityIndicator color={COLORS.primary} /> : <>
      <Text style={styles.emptyTitle}>{consumerError ? 'Unable to load people' : discoveryTab === 'Following' ? "You're not following anyone yet." : 'No people to show right now.'}</Text>
      <Text style={styles.emptyText}>{consumerError || (discoveryTab === 'Following' ? 'Follow people from their profiles to find them here. Only available profiles are shown.' : 'New profiles will appear here when available. Pull down to refresh.')}</Text>
      {consumerError ? <Button variant="ghost" title="Try again" onPress={refresh} style={{ marginTop: 14, paddingHorizontal: 24 }} /> : null}
    </>}
  </View>;
  return <View style={styles.container} onLayout={(e)=>setHeight(e.nativeEvent.layout.height)}>
    {consumers.length ? <FlatList data={consumers} keyExtractor={(consumer) => consumer.uid} pagingEnabled snapToInterval={height} decelerationRate="fast" showsVerticalScrollIndicator={false}
      getItemLayout={(_, i) => ({ length: height, offset: height * i, index: i })} windowSize={3} refreshing={false} onRefresh={refresh}
      renderItem={({item})=><ConsumerPage consumer={item} navigation={navigation} height={height}/>}/> : empty}
    <View style={[styles.top, { paddingTop: insets.top + 10 }]} pointerEvents="box-none">
      <View style={styles.tabs}>{['For You', 'Following'].map((tab) => (
        <Pressy key={tab} accessibilityRole="tab" accessibilityState={{ selected: discoveryTab === tab }} style={styles.tab} onPress={() => setDiscoveryTab(tab)}>
          <Text style={[styles.tabText, discoveryTab === tab && styles.selectedTabText]}>{tab}</Text>{discoveryTab === tab && <FadeIn from={0} duration={200}><View style={styles.underline}/></FadeIn>}
        </Pressy>
      ))}</View>
      <View style={styles.topRow}>
        <View style={styles.chip}><Text style={styles.chipLabel}>TODAY</Text><Text style={styles.chipValue}>{todayError?'Unavailable':today?today.visitors:'Loading...'}</Text><Text style={styles.chipLabel}>visitors</Text></View>
        <Pressy style={[styles.story, !uploadsEnabled && { opacity: 0.6 }]} disabled={!uploadsEnabled} accessibilityState={{disabled:!uploadsEnabled}} accessibilityLabel={uploadsEnabled?'Add Story':'Add Story, uploads unavailable'} onPress={()=>uploadsEnabled&&current()&&navigation.navigate('MyStories')}><Camera color="#FFFFFF" size={18}/><Text style={styles.storyText}>{uploadsEnabled?'Story':'Stories off'}</Text></Pressy>
      </View>
      <View style={styles.statusCard}><View style={[styles.statusDot,{backgroundColor:availability==='online'?COLORS.online:availability==='busy'?'#F59E0B':'#8A8290'}]}/><View style={{flex:1}}><Text style={styles.sectionLabel}>CALL AVAILABILITY</Text><Text style={styles.statusTitle}>{statusText}</Text></View><Switch accessibilityLabel="Host availability" disabled={updating||!status?.canToggle||availability==='busy'} value={availability==='online'} onValueChange={updateOnlineStatus} trackColor={{true:COLORS.primary,false:'#3A3540'}} thumbColor="#FFFFFF" ios_backgroundColor="#3A3540"/>{updating&&<ActivityIndicator color={COLORS.primary}/>}</View>
      <HostGoalsRings journey={journey} error={journeyError} onRetry={refresh} onPress={()=>current()&&navigation.navigate('HostJourney')}/>
      {(statusError||todayError)&&<Pressy onPress={refresh}><Text style={styles.retry}>{statusError?'Retry availability':'Retry summary'}</Text></Pressy>}
    </View>
    {journey?.levelUp&&<LevelUpCard levelUp={journey.levelUp} rank={journey.rank.name} onClose={closeLevelUp} onRate={()=>{closeLevelUp();navigation.navigate('HostCallRate');}}/>}
  </View>;
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  page: { width: '100%', backgroundColor: '#000' },
  placeholder: { backgroundColor: COLORS.surface, alignItems: 'center', justifyContent: 'center' }, initial: { color: COLORS.textSecondary, fontSize: 90, fontWeight: '800' },
  shadeTop: { position: 'absolute', top: 0, left: 0, right: 0, height: 240 },
  caption: { position: 'absolute', left: 16, right: 96, bottom: 28 },
  name: { color: '#FFFFFF', fontSize: 24, fontWeight: '800' }, meta: { color: 'rgba(255,255,255,.88)', fontSize: 13, fontWeight: '600', marginTop: 3 }, bio: { color: '#FFFFFF', fontSize: 14, lineHeight: 19, marginTop: 8 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30, paddingTop: 160 },
  emptyTitle: { color: COLORS.text, fontSize: 18, fontWeight: '800', textAlign: 'center' }, emptyText: { color: COLORS.textSecondary, textAlign: 'center', marginTop: 7, lineHeight: 20, fontSize: 13.5 },
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 14 },
  tabs: { flexDirection: 'row', justifyContent: 'center', gap: 22 }, tab: { alignItems: 'center', paddingVertical: 4 },
  tabText: { color: 'rgba(255,255,255,.65)', fontSize: 16, fontWeight: '700' }, selectedTabText: { color: '#FFFFFF' }, underline: { height: 2, width: 28, borderRadius: 1, backgroundColor: '#FFFFFF', marginTop: 4 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 12, borderRadius: 999, backgroundColor: 'rgba(0,0,0,.45)' },
  chipLabel: { color: 'rgba(255,255,255,.75)', fontSize: 11, fontWeight: '700' }, chipValue: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  story: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 12, borderRadius: 999, backgroundColor: 'rgba(0,0,0,.45)' }, storyText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  statusCard: { marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingLeft: 14, paddingRight: 10, borderRadius: 16, backgroundColor: 'rgba(13,12,15,.72)', borderWidth: 1, borderColor: 'rgba(255,255,255,.08)' },
  statusDot: { width: 10, height: 10, borderRadius: 5 },
  sectionLabel: { color: 'rgba(255,255,255,.65)', fontSize: 10, fontWeight: '800', letterSpacing: 1 }, statusTitle: { color: '#FFFFFF', fontSize: 15.5, fontWeight: '800' },
  retry: { color: COLORS.primary, fontWeight: '800', marginTop: 6, marginLeft: 4 },
});
export default HostDashboardScreen;
