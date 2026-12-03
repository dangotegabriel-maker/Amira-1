import {useSessionGuard} from '../../hooks/useSessionGuard';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, AppState, Easing, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from '../../components/ThemedText';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import { History, MessageCircle, RefreshCw, Sparkles, UserRound, Video } from 'lucide-react-native';
import { COLORS } from '../../theme/COLORS';
import { useUser } from '../../context/UserContext';
import { discoveryService } from '../../services/discoveryService';
import {useDiscoveryFilters} from '../../hooks/useDiscoveryFilters';
import {filterDiscoveryHosts} from '../../utils/discoveryFilters';
import HostCard from '../../components/HostCard';
import { startVideoCall } from '../../services/callNavigationService';
import {quickMatchService} from '../../services/quickMatchService';

const SEARCHING=['searching','offering','connecting'];
// Two soft rings pulse out from the Quick Match icon while a match is being found.
const MatchingPulse=({active})=>{
  const pulse=useRef(new Animated.Value(0)).current;
  useEffect(()=>{if(!active){pulse.setValue(0);return undefined;}
    const loop=Animated.loop(Animated.timing(pulse,{toValue:1,duration:1400,easing:Easing.out(Easing.ease),useNativeDriver:true}));loop.start();return()=>loop.stop();},[active,pulse]);
  const ring=(delay)=>{const v=pulse.interpolate({inputRange:[0,1],outputRange:[delay,1+delay]});
    return {transform:[{scale:v.interpolate({inputRange:[0,1,2],outputRange:[1,2.1,1],extrapolate:'clamp'})}],opacity:v.interpolate({inputRange:[0,1,2],outputRange:[0.45,0,0],extrapolate:'clamp'})};};
  return <View style={styles.pulseWrap} accessibilityLabel={active?'Matching in progress':undefined}>
    {active?<><Animated.View style={[styles.pulseRing,ring(0)]}/><Animated.View style={[styles.pulseRing,ring(0.5)]}/></>:null}
    <View style={styles.pulseCore}><Sparkles color="white" size={20}/></View>
  </View>;
};

const MatchScreen = ({ navigation }) => {
  const { user } = useUser();
  const [filters]=useDiscoveryFilters(); const focused=useIsFocused();
  const current=useSessionGuard();
  const quickRequest=useMemo(()=>({id:null}),[current]);
  const seen=useRef([]),request=useRef(0);
  const [error,setError]=useState('');
  const [hosts, setHosts] = useState([]);
  const [match, setMatch] = useState(null);
  const [loading, setLoading] = useState(true);
  const callCurrent=useSessionGuard(match?.uid,focused);
  const [quick,setQuick]=useState(null);const [quickBusy,setQuickBusy]=useState(false);
  const [summary,setSummary]=useState(null);
  const loadSummary=useCallback(()=>{if(!quickMatchService.summary)return;Promise.resolve(quickMatchService.summary()).then(value=>{if(current()&&value)setSummary(value);}).catch(()=>{});},[current]);
  useFocusEffect(useCallback(()=>{loadSummary();},[loadSummary]));
  const quickStatus=quick?.status;
  useEffect(()=>{if(quickStatus&&!SEARCHING.includes(quickStatus)&&quickStatus!=='accepted')loadSummary();},[quickStatus,loadSummary]);
  const quickNavigated=useRef(null),quickLock=useMemo(()=>({current:false,version:0}),[current]);
  useEffect(()=>{setQuick(null);setQuickBusy(false);quickNavigated.current=null;},[current]);
  useEffect(()=>{
    if(!current()||!quick||!['searching','offering','accepted','connecting'].includes(quick.status))return undefined;
    let active=true,pending=false;
    const sync=async()=>{if(!active||!current()||pending||quickLock.current||AppState.currentState!=='active')return;pending=true;const version=quickLock.version;try{const value=await quickMatchService.state();if(!active||!current()||quickLock.current||version!==quickLock.version||AppState.currentState!=='active')return;setQuick(value);if(['connecting','connected'].includes(value.status)&&value.callId&&quickNavigated.current!==value.callId){quickNavigated.current=value.callId;navigation.navigate('VideoCall',{call:value,creator:value.host});}}catch(_){if(active&&current()&&!quickLock.current&&version===quickLock.version)setQuick(previous=>({...previous,message:'Quick Match updates are unavailable. Retrying while this request remains active.'}));}finally{pending=false;}};
    const timer=setInterval(sync,3000);return()=>{active=false;clearInterval(timer);};
  },[quick?.requestId,quick?.status,navigation,current]);

  const findMatch = useCallback(async () => {
    const version=++request.current;setLoading(true);setError('');
    try {
      const eligible=filterDiscoveryHosts(await discoveryService.getApprovedHosts(),filters).filter(host=>host.hostStatus?.availability!=='busy');
      if(!current()||version!==request.current)return;
      setHosts(eligible);
      let nextMatch=discoveryService.getBestMatch(eligible,user,seen.current);
      if(!nextMatch){seen.current=[];nextMatch=discoveryService.getBestMatch(eligible,user,[]);}
      setMatch(nextMatch);
    } catch(e){if(current()&&version===request.current){setHosts([]);setMatch(null);setError('Matches could not be loaded. Try again.');}}
    finally {if(current()&&version===request.current)setLoading(false);}
  },[filters,user?.uid,user?.countryCode,current]);
  useFocusEffect(useCallback(()=>{findMatch();return()=>{request.current++;};},[findMatch]));

  const next = () => {
    if (!match) return findMatch([]);
    const nextSkipped = [...seen.current, match.uid];
    seen.current=nextSkipped;
    const nextMatch = discoveryService.getBestMatch(hosts, user, nextSkipped);
    if (nextMatch) { setMatch(nextMatch); }
    else { seen.current=[]; setMatch(discoveryService.getBestMatch(hosts, user, [])); }
  };

  if (loading) return <View style={styles.center}><Sparkles color={COLORS.primary} size={44} /><Text style={styles.finding}>Finding someone for you...</Text><ActivityIndicator color={COLORS.primary} /></View>;
  if (!match) return <View style={styles.center}><Sparkles color={COLORS.primary} size={44} /><Text style={styles.emptyTitle}>{error?'Matches unavailable':'No eligible Hosts right now'}</Text><Text style={styles.emptyText}>{error||'Try changing your Home filters or come back later.'}</Text><TouchableOpacity style={styles.primary} onPress={() => findMatch([])}><RefreshCw color="white" /><Text style={styles.primaryText}>Try Again</Text></TouchableOpacity></View>;

  const openProfile=()=>navigation.navigate('UserProfile',{userId:match.uid});
  const message=()=>navigation.navigate('ChatDetail',{userId:match.uid,name:match.username});
  const startQuick=async()=>{if(!current()||quickLock.current)return;quickLock.current=true;quickLock.version++;setQuickBusy(true);try{const id=quickRequest.id || (quickRequest.id=quickMatchService.requestId());const value=await quickMatchService.start(id);quickRequest.id=null;if(!current())return;setQuick(value);if(['connecting','connected'].includes(value.status)&&value.callId&&quickNavigated.current!==value.callId){quickNavigated.current=value.callId;navigation.navigate('VideoCall',{call:value,creator:value.host});}}catch(e){if(current())setQuick({status:'unavailable',message:'Quick Match result not confirmed. Please retry.'});}finally{quickLock.current=false;if(current())setQuickBusy(false)}};
  const cancelQuick=async()=>{if(!current()||quickLock.current||!quick?.requestId)return;quickLock.current=true;quickLock.version++;setQuickBusy(true);try{const value=await quickMatchService.cancel(quick.requestId);if(current())setQuick(value);}catch(e){if(current())setQuick(previous=>({...previous,message:'Quick Match result not confirmed. Please retry.'}));}finally{quickLock.current=false;if(current())setQuickBusy(false)}};
  const quickText={offering:'Waiting for a Host response…',searching:'Finding someone…',connecting:'Connecting…',no_match:'No one is available right now. Try again later.',cancelled:'Quick Match cancelled.',unavailable:quick?.message}[quick?.status];
  return <View style={styles.container}><Text style={styles.title}>Your Amira Match</Text><Text style={styles.subtitle}>Discover someone new and start a conversation.</Text><View style={styles.quickBox}><View style={styles.quickHead}><MatchingPulse active={SEARCHING.includes(quick?.status)}/><View style={{flex:1}}><Text style={styles.quickTitle}>Quick Match</Text>{summary?<Text style={styles.quickCount}>{summary.available>0?`${summary.available} Quick Match${summary.available===1?'':'es'} left`:'No Quick Matches left'} · {summary.dailyAllowance} free daily{summary.vipActive?' with VIP':''}</Text>:null}</View><TouchableOpacity accessibilityLabel="Match history" onPress={()=>navigation.navigate('QuickMatchHistory',{history:summary?.history||[]})} style={styles.historyButton}><History color={COLORS.primary} size={20}/></TouchableOpacity></View><Text style={styles.quickCopy}>{quick?.message||quickText||'Uses 1 Quick Match. Includes a 20 sec connected intro, then your Free Video Time. Before connection, the matched Host rate is protected for the call; paid time continues automatically in 10-second increments while you have enough Credits.'}</Text>{quick&&['searching','offering','connecting'].includes(quick.status)?<TouchableOpacity onPress={cancelQuick} disabled={quickBusy}><Text style={styles.cancel}>Cancel</Text></TouchableOpacity>:summary&&summary.available<1&&!quickBusy?<TouchableOpacity style={[styles.quickButton,styles.quickMuted]} onPress={()=>navigation.navigate('Rewards')}><Text style={styles.quickMutedText}>Earn more in Rewards, or come back tomorrow</Text></TouchableOpacity>:<TouchableOpacity style={styles.quickButton} onPress={startQuick} disabled={quickBusy}><Text style={styles.white}>{quickBusy?'Starting…':'Start Quick Match'}</Text></TouchableOpacity>}</View><HostCard host={match} compact autoCycle={focused} onPress={openProfile} onCallPress={() => startVideoCall({ navigation,isCurrent:callCurrent, creator: match })} /><View style={styles.actions}><TouchableOpacity style={styles.secondary} onPress={openProfile}><UserRound color={COLORS.primary} /><Text style={styles.secondaryText}>Profile</Text></TouchableOpacity><TouchableOpacity style={styles.secondary} onPress={message}><MessageCircle color={COLORS.primary} /><Text style={styles.secondaryText}>Message</Text></TouchableOpacity><TouchableOpacity disabled={match.hostStatus?.availability!=='online'||!match.hostProfile?.videoRateCredits} style={styles.secondary} onPress={() => startVideoCall({ navigation,isCurrent:callCurrent, creator: match })}><Video color={COLORS.primary} /><Text style={styles.secondaryText}>Video</Text></TouchableOpacity></View><TouchableOpacity style={styles.primary} onPress={next}><RefreshCw color="white" /><Text style={styles.primaryText}>Next Match</Text></TouchableOpacity></View>;
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background, padding: 20, paddingTop: 58 }, center: { flex: 1, backgroundColor: COLORS.background, alignItems: 'center', justifyContent: 'center', padding: 30 },
  title: { color: COLORS.text, fontSize: 28, fontWeight: '900' }, subtitle: { color: COLORS.textSecondary, marginTop: 5, marginBottom: 18, lineHeight: 19 }, finding: { color: COLORS.text, fontSize: 20, fontWeight: '900', marginVertical: 18 }, emptyTitle: { color: COLORS.text, fontSize: 23, fontWeight: '900', marginTop: 16 }, emptyText: { color: COLORS.textSecondary, textAlign: 'center', lineHeight: 21, marginTop: 8, marginBottom: 18 },
  quickBox:{backgroundColor:COLORS.surface,borderRadius:18,padding:14,marginBottom:14},quickHead:{flexDirection:'row',alignItems:'center',gap:12},quickCount:{color:COLORS.primary,fontWeight:'800',fontSize:12,marginTop:2},historyButton:{width:36,height:36,borderRadius:18,backgroundColor:COLORS.primarySoft,alignItems:'center',justifyContent:'center'},quickMuted:{backgroundColor:COLORS.primarySoft},quickMutedText:{color:COLORS.primary,fontWeight:'800'},
  pulseWrap:{width:44,height:44,alignItems:'center',justifyContent:'center'},pulseRing:{position:'absolute',width:44,height:44,borderRadius:22,backgroundColor:COLORS.primary},pulseCore:{width:40,height:40,borderRadius:20,backgroundColor:COLORS.primary,alignItems:'center',justifyContent:'center'},quickTitle:{fontSize:18,fontWeight:'900',color:COLORS.text},quickCopy:{color:COLORS.textSecondary,marginVertical:7},quickButton:{backgroundColor:COLORS.primary,borderRadius:18,padding:11,alignItems:'center'},white:{color:'white',fontWeight:'900'},cancel:{color:'#DC2626',fontWeight:'900'},
  actions: { flexDirection: 'row', gap: 8 }, secondary: { flex: 1, minHeight: 58, backgroundColor: COLORS.surface, borderRadius: 15, alignItems: 'center', justifyContent: 'center' }, secondaryText: { color: COLORS.text, fontSize: 11, fontWeight: '800', marginTop: 3 }, primary: { minHeight: 56, borderRadius: 28, backgroundColor: COLORS.primary, marginTop: 16, paddingHorizontal: 24, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' }, primaryText: { color: 'white', fontSize: 16, fontWeight: '900' },
});
export default MatchScreen;
