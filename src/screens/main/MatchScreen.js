import {useSessionGuard} from '../../hooks/useSessionGuard';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, AppState, Easing, Image, ScrollView, StyleSheet, View } from 'react-native';
import { Button, FadeIn, Gradient, Pressy, useInsets } from '../../components/ui';
import { Text } from '../../components/ThemedText';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import { History, MessageCircle, RefreshCw, ShieldCheck, Sparkles, UserRound, Video, X } from 'lucide-react-native';
import { COLORS } from '../../theme/COLORS';
import { useUser } from '../../context/UserContext';
import { discoveryService } from '../../services/discoveryService';
import {useDiscoveryFilters} from '../../hooks/useDiscoveryFilters';
import {filterDiscoveryHosts} from '../../utils/discoveryFilters';
import HostCard from '../../components/HostCard';
import { startVideoCall } from '../../services/callNavigationService';
import {quickMatchService} from '../../services/quickMatchService';

const SEARCHING=['searching','offering','connecting'];
const MatchScreen = ({ navigation }) => {
  const { user } = useUser();
  const insets=useInsets();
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

  const openProfile=()=>navigation.navigate('UserProfile',{userId:match?.uid});
  const message=()=>navigation.navigate('ChatDetail',{userId:match.uid,name:match.username});
  const startQuick=async()=>{if(!current()||quickLock.current)return;quickLock.current=true;quickLock.version++;setQuickBusy(true);try{const id=quickRequest.id || (quickRequest.id=quickMatchService.requestId());const value=await quickMatchService.start(id);quickRequest.id=null;if(!current())return;setQuick(value);if(['connecting','connected'].includes(value.status)&&value.callId&&quickNavigated.current!==value.callId){quickNavigated.current=value.callId;navigation.navigate('VideoCall',{call:value,creator:value.host});}}catch(e){if(current())setQuick({status:'unavailable',message:'Quick Match result not confirmed. Please retry.'});}finally{quickLock.current=false;if(current())setQuickBusy(false)}};
  const cancelQuick=async()=>{if(!current()||quickLock.current||!quick?.requestId)return;quickLock.current=true;quickLock.version++;setQuickBusy(true);try{const value=await quickMatchService.cancel(quick.requestId);if(current())setQuick(value);}catch(e){if(current())setQuick(previous=>({...previous,message:'Quick Match result not confirmed. Please retry.'}));}finally{quickLock.current=false;if(current())setQuickBusy(false)}};
  const quickText={offering:'Waiting for a Host response…',searching:'Finding someone…',connecting:'Connecting…',no_match:'No one is available right now. Try again later.',cancelled:'Quick Match cancelled.',unavailable:quick?.message}[quick?.status];
  const searching=SEARCHING.includes(quick?.status);
  const orbit=hosts.filter(h=>h.profilePic).slice(0,3);
  const callable=match&&match.hostStatus?.availability==='online'&&match.hostProfile?.videoRateCredits;
  return <View style={styles.container}>
    <Gradient radial colors={[COLORS.secondary,COLORS.primary,'#1A0B14']} style={StyleSheet.absoluteFill}/>
    <View style={[styles.top,{paddingTop:insets.top+8}]}>
      <Pressy accessibilityLabel="Close" style={styles.topBtn} onPress={()=>navigation.goBack?.()}><X color="#FFFFFF" size={22}/></Pressy>
      <Text style={styles.topTitle}>Quick Match</Text>
      <Pressy accessibilityLabel="Match history" style={styles.topBtn} onPress={()=>navigation.navigate('QuickMatchHistory',{history:summary?.history||[]})}><History color="#FFFFFF" size={20}/></Pressy>
    </View>
    <ScrollView contentContainerStyle={[styles.content,{paddingBottom:insets.bottom+24}]} showsVerticalScrollIndicator={false}>
      <Radar active={searching} center={user?.profilePic} orbit={orbit}/>
      <FadeIn key={quick?.status||'idle'}>
        <Text style={styles.finding}>{searching?'Finding someone for you…':'Meet someone in seconds'}</Text>
        <Text style={styles.quickCopy}>{(quick&&(quick.message||quickText))||'Each match starts with a short connected intro. Paid time continues only if you both stay.'}</Text>
      </FadeIn>
      <View style={styles.safe}><ShieldCheck color="#FFFFFF" size={18}/><View style={{flex:1}}><Text style={styles.safeTitle}>You are protected</Text><Text style={styles.safeText}>Report or skip any time. Calls are moderated.</Text></View></View>
      {summary?<Text style={styles.count}>{summary.available>0?`${summary.available} Quick Match${summary.available===1?'':'es'} left`:'No Quick Matches left'} · {summary.dailyAllowance} free daily{summary.vipActive?' with VIP':''}</Text>:null}
      {quick&&SEARCHING.includes(quick.status)?<Button variant="white" title="Cancel" onPress={cancelQuick} disabled={quickBusy}/>
        :summary&&summary.available<1&&!quickBusy?<Button variant="white" title="Earn more in Rewards, or come back tomorrow" onPress={()=>navigation.navigate('Rewards')}/>
        :<Button variant="white" title={quickBusy?'Starting…':'Start Quick Match'} accessibilityLabel="Start Quick Match" onPress={startQuick} disabled={quickBusy}/>}

      <Text style={styles.sec}>OR PICK SOMEONE YOURSELF</Text>
      {loading?<View style={styles.poolCard}><ActivityIndicator color="#FFFFFF"/><Text style={styles.poolHint}>Finding someone for you...</Text></View>
        :!match?<View style={styles.poolCard}><Sparkles color="#FFFFFF" size={30}/><Text style={styles.emptyTitle}>{error?'Matches unavailable':'No eligible Hosts right now'}</Text><Text style={styles.emptyText}>{error||'Try changing your filters in Explore or come back later.'}</Text><Button variant="ghost" icon={RefreshCw} title="Try Again" onPress={()=>findMatch([])} style={styles.glass} textStyle={{color:'#FFFFFF'}}/></View>
        :<FadeIn key={match.uid}><HostCard host={match} compact autoCycle={focused} onPress={openProfile} onCallPress={() => startVideoCall({ navigation,isCurrent:callCurrent, creator: match })} />
          <View style={styles.actions}>
            <Pressy outerStyle={{flex:1}} style={styles.secondary} onPress={openProfile}><UserRound color="#FFFFFF" size={20}/><Text style={styles.secondaryText}>Profile</Text></Pressy>
            <Pressy outerStyle={{flex:1}} style={styles.secondary} onPress={message}><MessageCircle color="#FFFFFF" size={20}/><Text style={styles.secondaryText}>Message</Text></Pressy>
            <Pressy outerStyle={{flex:1}} disabled={!callable} style={[styles.secondary,!callable&&{opacity:0.5}]} onPress={() => startVideoCall({ navigation,isCurrent:callCurrent, creator: match })}><Video color="#FFFFFF" size={20}/><Text style={styles.secondaryText}>Video</Text></Pressy>
          </View>
          <Button icon={RefreshCw} title="Next Match" onPress={next} style={{marginTop:10}}/>
        </FadeIn>}
    </ScrollView>
  </View>;
};

// Rings ripple out from your photo while a match is searched for; Hosts who
// are free right now sit on the rings.
const Radar=({active,center,orbit})=>{
  const pulse=useRef(new Animated.Value(0)).current;
  useEffect(()=>{if(!active||process.env.NODE_ENV==='test'){pulse.setValue(0);return undefined;}
    const loop=Animated.loop(Animated.timing(pulse,{toValue:1,duration:1800,easing:Easing.out(Easing.ease),useNativeDriver:true}));loop.start();return()=>loop.stop();},[active,pulse]);
  const ripple={transform:[{scale:pulse.interpolate({inputRange:[0,1],outputRange:[0.4,1.15]})}],opacity:pulse.interpolate({inputRange:[0,1],outputRange:[0.5,0]})};
  const spots=[{left:40,top:60,size:52},{right:40,top:20,size:44},{right:40,bottom:30,size:56}];
  return <View style={styles.radar} accessibilityLabel={active?'Matching in progress':undefined}>
    {[130,220,310].map(d=><View key={d} style={[styles.ring,{width:d,height:d,borderRadius:d/2}]}/>)}
    {active?<Animated.View style={[styles.ring,styles.ripple,{width:310,height:310,borderRadius:155},ripple]}/>:null}
    <View style={styles.me}>{center?<Image source={{uri:center}} style={styles.meImg}/>:<Sparkles color="#FFFFFF" size={40}/>}</View>
    {orbit.map((h,i)=><FadeIn key={h.uid} index={i+1} style={[styles.orbit,spots[i],{width:spots[i].size,height:spots[i].size,borderRadius:spots[i].size/2}]}><Image source={{uri:h.profilePic}} style={{width:'100%',height:'100%'}}/></FadeIn>)}
  </View>;
};

const styles = StyleSheet.create({
  container:{flex:1,backgroundColor:'#1A0B14'},
  top:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:16,paddingBottom:4},
  topBtn:{width:40,height:40,borderRadius:14,backgroundColor:'rgba(0,0,0,0.2)',alignItems:'center',justifyContent:'center'},
  topTitle:{color:'#FFFFFF',fontSize:19,fontWeight:'800'},
  content:{paddingHorizontal:18},
  radar:{height:330,marginTop:6,alignItems:'center',justifyContent:'center'},
  ring:{position:'absolute',borderWidth:1.5,borderColor:'rgba(255,255,255,0.28)'},
  ripple:{borderWidth:0,backgroundColor:'rgba(255,255,255,0.35)'},
  me:{width:96,height:96,borderRadius:48,borderWidth:3,borderColor:'#FFFFFF',overflow:'hidden',alignItems:'center',justifyContent:'center',backgroundColor:'rgba(255,255,255,0.15)'},
  meImg:{width:'100%',height:'100%'},
  orbit:{position:'absolute',borderWidth:3,borderColor:'#FFFFFF',overflow:'hidden'},
  finding:{color:'#FFFFFF',fontSize:21,fontWeight:'800',textAlign:'center'},
  quickCopy:{color:'rgba(255,255,255,0.85)',fontSize:13,textAlign:'center',marginTop:6,marginBottom:14,lineHeight:18},
  safe:{flexDirection:'row',gap:10,alignItems:'center',padding:12,borderRadius:14,backgroundColor:'rgba(255,255,255,0.15)',marginBottom:12},
  safeTitle:{color:'#FFFFFF',fontWeight:'800',fontSize:13},safeText:{color:'rgba(255,255,255,0.85)',fontSize:12,marginTop:1},
  count:{color:'rgba(255,255,255,0.85)',fontSize:12,textAlign:'center',marginBottom:10},
  sec:{color:'rgba(255,255,255,0.7)',fontSize:11.5,fontWeight:'800',letterSpacing:1.4,marginTop:26,marginBottom:10},
  poolCard:{alignItems:'center',padding:22,borderRadius:16,backgroundColor:'rgba(0,0,0,0.25)',gap:6},
  poolHint:{color:'#FFFFFF',fontWeight:'700',marginTop:8},
  emptyTitle:{color:'#FFFFFF',fontSize:19,fontWeight:'800',marginTop:8,textAlign:'center'},emptyText:{color:'rgba(255,255,255,0.85)',textAlign:'center',lineHeight:20,marginBottom:10},
  glass:{backgroundColor:'rgba(255,255,255,0.15)',borderColor:'rgba(255,255,255,0.25)',alignSelf:'stretch'},
  actions:{flexDirection:'row',gap:8,marginTop:10},
  secondary:{height:58,backgroundColor:'rgba(0,0,0,0.3)',borderRadius:14,alignItems:'center',justifyContent:'center'},
  secondaryText:{color:'#FFFFFF',fontSize:11.5,fontWeight:'800',marginTop:3},
});
export default MatchScreen;
