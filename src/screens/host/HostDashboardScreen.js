import { useSessionGuard } from '../../hooks/useSessionGuard';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Dimensions, FlatList, Image, StyleSheet, Switch, TouchableOpacity, View } from 'react-native';
import { Text } from '../../components/ThemedText';
import { useIsFocused } from '@react-navigation/native';
import {hostConnectService} from '../../services/hostConnectService';
import { COLORS } from '../../theme/COLORS';
import { Camera, UserRound } from 'lucide-react-native';
import FeedRail, { RailAvatar, RailButton } from '../../components/FeedRail';

import { useUser } from '../../context/UserContext';
import { isApprovedHost } from '../../models/userModel';
import { discoveryService } from '../../services/discoveryService';
import { getCountryByCode } from '../../data/countries';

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
    <View pointerEvents="none" style={styles.shadeTop}/><View pointerEvents="none" style={styles.shadeBottom}/>
    <FeedRail style={{bottom:40}}>
      <RailAvatar uri={consumer.profilePic} onPress={open} accessibilityLabel={`Open ${consumer.username} profile`}/>
      <RailButton tone="plain" label="Profile" accessibilityLabel={`View ${consumer.username}`} onPress={open} icon={<UserRound color="#FFFFFF" size={26}/>}/>
    </FeedRail>
    <TouchableOpacity activeOpacity={0.9} style={styles.caption} onPress={open}>
      <Text numberOfLines={1} style={styles.name}>{consumer.username}</Text>
      {!!details && <Text numberOfLines={2} style={styles.meta}>{details}</Text>}
      {(consumer.bio || interests.length > 0) && <Text numberOfLines={2} style={styles.bio}>{consumer.bio || interests.slice(0, 2).join(' / ')}</Text>}
    </TouchableOpacity>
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
  const toggleLock=useRef(false), statusVersion=useRef(0);
  const uploadsEnabled=process.env.EXPO_PUBLIC_ENABLE_MEDIA_UPLOADS==='true';
  const isFocused = useIsFocused();
  const current = useSessionGuard('', isFocused);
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
      {consumerError ? <TouchableOpacity onPress={refresh} style={styles.messageButton}><Text style={styles.messageText}>Try again</Text></TouchableOpacity> : null}
    </>}
  </View>;
  return <View style={styles.container} onLayout={(e)=>setHeight(e.nativeEvent.layout.height)}>
    {consumers.length ? <FlatList data={consumers} keyExtractor={(consumer) => consumer.uid} pagingEnabled snapToInterval={height} decelerationRate="fast" showsVerticalScrollIndicator={false}
      getItemLayout={(_, i) => ({ length: height, offset: height * i, index: i })} windowSize={3} refreshing={false} onRefresh={refresh}
      renderItem={({item})=><ConsumerPage consumer={item} navigation={navigation} height={height}/>}/> : empty}
    <View style={styles.top} pointerEvents="box-none">
      <View style={styles.tabs}>{['For You', 'Following'].map((tab) => (
        <TouchableOpacity key={tab} accessibilityRole="tab" accessibilityState={{ selected: discoveryTab === tab }} style={styles.tab} onPress={() => setDiscoveryTab(tab)}>
          <Text style={[styles.tabText, discoveryTab === tab && styles.selectedTabText]}>{tab}</Text>{discoveryTab === tab && <View style={styles.underline}/>}
        </TouchableOpacity>
      ))}</View>
      <View style={styles.topRow}>
        <View style={styles.chip}><Text style={styles.chipLabel}>TODAY</Text><Text style={styles.chipValue}>{todayError?'Unavailable':today?today.visitors:'Loading...'}</Text><Text style={styles.chipLabel}>visitors</Text></View>
        <TouchableOpacity style={styles.story} disabled={!uploadsEnabled} accessibilityState={{disabled:!uploadsEnabled}} accessibilityLabel={uploadsEnabled?'Add Story':'Add Story, uploads unavailable'} onPress={()=>uploadsEnabled&&current()&&navigation.navigate('MyStories')}><Camera color="#FFFFFF" size={18}/><Text style={styles.storyText}>{uploadsEnabled?'Story':'Stories off'}</Text></TouchableOpacity>
      </View>
      <View style={styles.statusCard}><View style={[styles.statusDot,{backgroundColor:availability==='online'?COLORS.online:availability==='busy'?'#F59E0B':'#8A8290'}]}/><View style={{flex:1}}><Text style={styles.sectionLabel}>CALL AVAILABILITY</Text><Text style={styles.statusTitle}>{statusText}</Text></View><Switch accessibilityLabel="Host availability" disabled={updating||!status?.canToggle||availability==='busy'} value={availability==='online'} onValueChange={updateOnlineStatus} trackColor={{true:COLORS.online}}/>{updating&&<ActivityIndicator color={COLORS.primary}/>}</View>
      {(statusError||todayError)&&<TouchableOpacity onPress={refresh}><Text style={styles.retry}>{statusError?'Retry availability':'Retry summary'}</Text></TouchableOpacity>}
    </View>
  </View>;
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  page: { width: '100%', backgroundColor: '#000' },
  placeholder: { backgroundColor: COLORS.surfaceAlt, alignItems: 'center', justifyContent: 'center' }, initial: { color: COLORS.textSecondary, fontSize: 90, fontWeight: '900' },
  shadeTop: { position: 'absolute', top: 0, left: 0, right: 0, height: 230, backgroundColor: 'rgba(0,0,0,.35)' },
  shadeBottom: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 260, backgroundColor: 'rgba(0,0,0,.42)' },
  caption: { position: 'absolute', left: 16, right: 96, bottom: 24 },
  name: { color: '#FFFFFF', fontSize: 26, fontWeight: '900' }, meta: { color: 'rgba(255,255,255,.9)', fontSize: 13, fontWeight: '600', marginTop: 2 }, bio: { color: '#FFFFFF', fontSize: 14, lineHeight: 19, marginTop: 8 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30, paddingTop: 160 },
  emptyTitle: { color: COLORS.text, fontSize: 19, fontWeight: '900', textAlign: 'center' }, emptyText: { color: COLORS.textSecondary, textAlign: 'center', marginTop: 7, lineHeight: 20 },
  messageButton: { backgroundColor: COLORS.primarySoft, paddingHorizontal: 18, minHeight: 44, borderRadius: 22, justifyContent: 'center', marginTop: 12 },
  messageText: { color: COLORS.primary, fontWeight: '800' },
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingTop: 52, paddingHorizontal: 14 },
  tabs: { flexDirection: 'row', justifyContent: 'center', gap: 22 }, tab: { alignItems: 'center', paddingVertical: 4 },
  tabText: { color: 'rgba(255,255,255,.7)', fontSize: 16, fontWeight: '800' }, selectedTabText: { color: '#FFFFFF' }, underline: { height: 3, width: 26, borderRadius: 2, backgroundColor: COLORS.surfaceAlt, marginTop: 4 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: 'rgba(0,0,0,.45)' },
  chipLabel: { color: 'rgba(255,255,255,.75)', fontSize: 11, fontWeight: '800' }, chipValue: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' },
  story: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: 'rgba(0,0,0,.45)' }, storyText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  statusCard: { marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingLeft: 14, paddingRight: 8, borderRadius: 18, backgroundColor: 'rgba(20,18,24,.78)' },
  statusDot: { width: 10, height: 10, borderRadius: 5 },
  sectionLabel: { color: 'rgba(255,255,255,.7)', fontSize: 10, fontWeight: '900', letterSpacing: 1 }, statusTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '900' },
  retry: { color: COLORS.primary, fontWeight: '800', marginTop: 6, marginLeft: 4 },
});
export default HostDashboardScreen;
