import { useSessionGuard } from '../../hooks/useSessionGuard';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, StyleSheet, Switch, View } from 'react-native';
import { Button, FadeIn, Pressy, useInsets } from '../../components/ui';
import { Text } from '../../components/ThemedText';
import { useIsFocused } from '@react-navigation/native';
import {hostConnectService} from '../../services/hostConnectService';
import { COLORS } from '../../theme/COLORS';
import { Camera } from 'lucide-react-native';
import PersonCard, { personGrid } from '../../components/PersonCard';

import { useUser } from '../../context/UserContext';
import { isApprovedHost } from '../../models/userModel';
import { discoveryService } from '../../services/discoveryService';
import { getCountryByCode } from '../../data/countries';
import { mediaUploadsEnabled } from '../../config/mediaUploads';
import { LevelUpCard } from './HostJourneyScreen';
import { hostJourneyService } from '../../services/hostJourneyService';

const ConsumerTile=({consumer,navigation})=>{
  const [failed,setFailed]=useState(false);
  useEffect(()=>setFailed(false),[consumer.uid,consumer.profilePic]);
  const country=getCountryByCode(consumer.countryCode);
  return <PersonCard name={consumer.username} age={consumer.age} uri={failed?'':consumer.profilePic} onImageError={()=>setFailed(true)} meta={[country?.flag,country?.name].filter(Boolean).join(' ')}
    onPress={()=>navigation.navigate('UserProfile',{userId:consumer.uid})} actionLabel={`Message ${consumer.username}`} onAction={()=>navigation.navigate('ChatDetail',{userId:consumer.uid,name:consumer.username})}/>;
};

const HostDashboardScreen = ({ navigation }) => {
  const { user } = useUser();
  const [updating, setUpdating] = useState(false);
  const [consumers, setConsumers] = useState([]);
  const [loadingConsumers, setLoadingConsumers] = useState(true);
  const [consumerError, setConsumerError] = useState('');
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [discoveryTab, setDiscoveryTab] = useState('For You');
  const [refreshing, setRefreshing] = useState(false);
  const shownKey = useRef('');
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
    // Coming back from a profile refreshes quietly, so the grid keeps its place.
    const feedKey = `${user.uid}:${discoveryTab}`;
    if (shownKey.current !== feedKey) { shownKey.current = ''; setConsumers([]); setLoadingConsumers(true); }
    setConsumerError('');
    const loadConsumers = discoveryTab === 'Following'
      ? discoveryService.getFollowingConsumers : discoveryService.getConsumersForHosts;
    loadConsumers(user.uid)
      .then((profiles) => { if (!cancelled && current()) { shownKey.current = feedKey; setConsumers(profiles); } })
      .catch(() => {
        if (!cancelled && current()) {
          shownKey.current = '';
          setConsumers([]);
          setConsumerError('Could not load people right now. Please try again.');
        }
      })
      .finally(() => { if (!cancelled && current()) { setLoadingConsumers(false); setRefreshing(false); } });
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
  return <View style={styles.container}>
    <View style={[styles.top, { paddingTop: insets.top + 10 }]}>
      <View style={styles.tabs}>{['For You', 'Following'].map((tab) => (
        <Pressy key={tab} accessibilityRole="tab" accessibilityState={{ selected: discoveryTab === tab }} style={styles.tab} onPress={() => setDiscoveryTab(tab)}>
          <Text style={[styles.tabText, discoveryTab === tab && styles.selectedTabText]}>{tab}</Text>{discoveryTab === tab && <FadeIn from={0} duration={200}><View style={styles.underline}/></FadeIn>}
        </Pressy>
      ))}</View>
      <View style={styles.topRow}>
        <View style={styles.status}>
          <View style={[styles.statusDot,{backgroundColor:availability==='online'?COLORS.online:availability==='busy'?'#F59E0B':'#8A8290'}]}/>
          <View style={styles.statusBody}>
            <Text style={styles.statusTitle} numberOfLines={1}>{statusText}</Text>
            <View style={styles.today}><Text style={styles.todayText}>Visitors today</Text><Text style={styles.todayValue}>{todayError?'Unavailable':today?today.visitors:'...'}</Text></View>
          </View>
          <Switch accessibilityLabel="Host availability" disabled={updating||!status?.canToggle||availability==='busy'} value={availability==='online'} onValueChange={updateOnlineStatus} trackColor={{true:COLORS.primary,false:'#3A3540'}} thumbColor="#FFFFFF" ios_backgroundColor="#3A3540"/>{updating&&<ActivityIndicator color={COLORS.primary}/>}
        </View>
        {(journey||journeyError)&&<Pressy scaleTo={0.92} accessibilityRole="button" accessibilityLabel={journey?`Open your goals, ${journey.today?.done||0} of ${journey.today?.total||5} done, ${journey.streak?.count||0} day streak`:'Open your goals'} onPress={()=>current()&&navigation.navigate('HostJourney')} style={styles.goals}>
          <Text style={styles.goalsText}>🔥 {journey?journey.streak?.count||0:'Goals'}</Text>{journey&&<Text style={styles.goalsDone}>{journey.today?.done||0}/{journey.today?.total||5}</Text>}
        </Pressy>}
        <Pressy scaleTo={0.92} style={[styles.story, !uploadsEnabled && { opacity: 0.5 }]} disabled={!uploadsEnabled} accessibilityState={{disabled:!uploadsEnabled}} accessibilityLabel={uploadsEnabled?'Add Story':'Add Story, uploads unavailable'} onPress={()=>uploadsEnabled&&current()&&navigation.navigate('MyStories')}><Camera color="#FFFFFF" size={19}/></Pressy>
      </View>
      {(statusError||todayError)&&<Pressy onPress={refresh}><Text style={styles.retry}>{statusError?'Retry availability':'Retry summary'}</Text></Pressy>}
    </View>
    {consumers.length ? <FlatList data={consumers} keyExtractor={(consumer) => consumer.uid} numColumns={2} columnWrapperStyle={personGrid.row} contentContainerStyle={personGrid.content} showsVerticalScrollIndicator={false}
      initialNumToRender={6} windowSize={5} refreshing={refreshing} onRefresh={()=>{setRefreshing(true);refresh();}} renderItem={({item})=><ConsumerTile consumer={item} navigation={navigation}/>}/> : empty}
    {journey?.levelUp&&<LevelUpCard levelUp={journey.levelUp} rank={journey.rank.name} onClose={closeLevelUp} onRate={()=>{closeLevelUp();navigation.navigate('HostCallRate');}}/>}
  </View>;
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30 },
  emptyTitle: { color: COLORS.text, fontSize: 18, fontWeight: '800', textAlign: 'center' }, emptyText: { color: COLORS.textSecondary, textAlign: 'center', marginTop: 7, lineHeight: 20, fontSize: 13.5 },
  top: { paddingHorizontal: 14, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  tabs: { flexDirection: 'row', justifyContent: 'center', gap: 22 }, tab: { alignItems: 'center', paddingVertical: 4 },
  tabText: { color: 'rgba(255,255,255,.65)', fontSize: 16, fontWeight: '700' }, selectedTabText: { color: '#FFFFFF' }, underline: { height: 2, width: 28, borderRadius: 1, backgroundColor: '#FFFFFF', marginTop: 4 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  status: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9, height: 50, paddingLeft: 12, paddingRight: 8, borderRadius: 16, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  statusDot: { width: 9, height: 9, borderRadius: 5 }, statusBody: { flex: 1, minWidth: 0 },
  statusTitle: { color: COLORS.text, fontSize: 14.5, fontWeight: '800' },
  today: { flexDirection: 'row', gap: 4, marginTop: 1 }, todayText: { color: COLORS.textSecondary, fontSize: 11.5, fontWeight: '600' }, todayValue: { color: COLORS.text, fontSize: 11.5, fontWeight: '800' },
  goals: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 50, paddingHorizontal: 12, borderRadius: 16, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  goalsText: { color: COLORS.text, fontSize: 14, fontWeight: '800' }, goalsDone: { color: COLORS.textSecondary, fontSize: 12.5, fontWeight: '700' },
  story: { width: 50, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  retry: { color: COLORS.primary, fontWeight: '800', marginTop: 6, marginLeft: 4 },
});
export default HostDashboardScreen;
