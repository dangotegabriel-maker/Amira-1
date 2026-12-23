import {useSessionGuard} from '../../hooks/useSessionGuard';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, AppState, Easing, Image, ScrollView, StyleSheet, View } from 'react-native';
import { Button, FadeIn, Gradient, Pressy, useInsets } from '../../components/ui';
import { Text } from '../../components/ThemedText';
import { useFocusEffect } from '@react-navigation/native';
import { Gift, History, Search, ShieldCheck, Sparkle, Sparkles } from 'lucide-react-native';
import { COLORS } from '../../theme/COLORS';
import { useUser } from '../../context/UserContext';
import { discoveryService } from '../../services/discoveryService';
import {quickMatchService} from '../../services/quickMatchService';

const SEARCHING=['searching','offering','connecting'];
const MATCHED=['accepted','connecting'];
// How long both photos stay on screen before the video opens.
const MATCHED_MS=1200;

// The Match tab: one button that finds a Host who is free right now.
const MatchScreen = ({ navigation }) => {
  const { user } = useUser();
  const insets=useInsets();
  const current=useSessionGuard();
  const quickRequest=useMemo(()=>({id:null}),[current]);
  const [hosts,setHosts]=useState([]);
  const [quick,setQuick]=useState(null);const [quickBusy,setQuickBusy]=useState(false);
  const [summary,setSummary]=useState(null);
  const loadSummary=useCallback(()=>{if(!quickMatchService.summary)return;Promise.resolve(quickMatchService.summary()).then(value=>{if(current()&&value)setSummary(value);}).catch(()=>{});},[current]);
  useFocusEffect(useCallback(()=>{loadSummary();},[loadSummary]));
  const quickStatus=quick?.status;
  useEffect(()=>{if(quickStatus&&!SEARCHING.includes(quickStatus)&&quickStatus!=='accepted')loadSummary();},[quickStatus,loadSummary]);
  const [openedCall,setOpenedCall]=useState(null);
  const quickNavigated=useRef(null),quickLock=useMemo(()=>({current:false,version:0}),[current]);
  const latest=useRef(null),openTimer=useRef(null);latest.current=quick;
  useEffect(()=>{setQuick(null);setQuickBusy(false);quickNavigated.current=null;return()=>clearTimeout(openTimer.current);},[current]);
  // Opens the video once per call. A new match shows both photos first; a call that is already live opens at once.
  const openCall=useCallback(value=>{
    if(!['connecting','connected'].includes(value.status)||!value.callId||quickNavigated.current===value.callId)return;
    quickNavigated.current=value.callId;
    const open=()=>{setOpenedCall(value.callId);navigation.navigate('VideoCall',{call:value,creator:value.host});};
    if(value.status==='connected'){open();return;}
    openTimer.current=setTimeout(()=>{if(current()&&latest.current?.callId===value.callId&&['connecting','connected'].includes(latest.current.status))open();},MATCHED_MS);
  },[navigation,current]);
  useEffect(()=>{
    if(!current()||!quick||!['searching','offering','accepted','connecting'].includes(quick.status))return undefined;
    let active=true,pending=false;
    const sync=async()=>{if(!active||!current()||pending||quickLock.current||AppState.currentState!=='active')return;pending=true;const version=quickLock.version;try{const value=await quickMatchService.state();if(!active||!current()||quickLock.current||version!==quickLock.version||AppState.currentState!=='active')return;setQuick(value);openCall(value);}catch(_){if(active&&current()&&!quickLock.current&&version===quickLock.version)setQuick(previous=>({...previous,message:'Quick Match updates are unavailable. Retrying while this request remains active.'}));}finally{pending=false;}};
    const timer=setInterval(sync,3000);return()=>{active=false;clearInterval(timer);};
  },[quick?.requestId,quick?.status,openCall,current]);

  // The photos on the rings are Hosts who are online now.
  useFocusEffect(useCallback(()=>{
    let active=true;
    discoveryService.getApprovedHosts().then(value=>{if(active&&current())setHosts(value);}).catch(()=>{});
    return()=>{active=false;};
  },[current]));

  const startQuick=async()=>{if(!current()||quickLock.current)return;quickLock.current=true;quickLock.version++;setQuickBusy(true);try{const id=quickRequest.id || (quickRequest.id=quickMatchService.requestId());const value=await quickMatchService.start(id);quickRequest.id=null;if(!current())return;setQuick(value);openCall(value);}catch(e){if(current())setQuick({status:'unavailable',message:'Quick Match result not confirmed. Please retry.'});}finally{quickLock.current=false;if(current())setQuickBusy(false)}};
  const cancelQuick=async()=>{if(!current()||quickLock.current||!quick?.requestId)return;quickLock.current=true;quickLock.version++;setQuickBusy(true);try{const value=await quickMatchService.cancel(quick.requestId);if(current())setQuick(value);}catch(e){if(current())setQuick(previous=>({...previous,message:'Quick Match result not confirmed. Please retry.'}));}finally{quickLock.current=false;if(current())setQuickBusy(false)}};
  const quickText={offering:'Waiting for a Host to answer.',searching:'Waiting for a Host to answer.',no_match:'No one is available right now. Try again later.',cancelled:'Quick Match cancelled.'}[quick?.status];
  const matched=MATCHED.includes(quick?.status)&&quick.host?quick.host:null;
  const searching=[...SEARCHING,...MATCHED].includes(quick?.status)&&!matched;
  const busy=searching||Boolean(matched);
  // An unconfirmed start can always be retried, even if it used the last match.
  const none=Boolean(summary&&summary.available<1&&!quickBusy&&!busy&&quick?.status!=='unavailable');
  const online=hosts.filter(h=>h.profilePic&&h.hostStatus?.availability==='online').slice(0,3);
  const title=matched?`You matched with ${matched.username||'a Host'}`:searching?'Finding someone for you…':none?'That was your last one today':'Meet someone in seconds';
  const copy=matched?[matched.countryName,'Connecting your video…'].filter(Boolean).join(' · ')
    :none?'Your free match comes back tomorrow, or earn more in Rewards.'
      :quick?.message||quickText||'The first 20 seconds are an intro. Paid time continues only if you both stay.';
  return <View style={styles.container}>
    <Gradient radial colors={[COLORS.secondary,'#FF7F5E',COLORS.primary,'#B62A5C']} style={StyleSheet.absoluteFill}/>
    <View style={[styles.top,{paddingTop:insets.top+8}]}>
      {busy?<View style={styles.topSpace}/>:<Pressy accessibilityLabel="Find by Amira ID" style={styles.topBtn} onPress={()=>navigation.navigate('FindById')}><Search color="#FFFFFF" size={20}/></Pressy>}
      <Text style={styles.topTitle} accessibilityRole="header">Match</Text>
      {busy?<View style={styles.topSpace}/>:<Pressy accessibilityLabel="Match history" style={styles.topBtn} onPress={()=>navigation.navigate('QuickMatchHistory',{history:summary?.history||[]})}><History color="#FFFFFF" size={20}/></Pressy>}
    </View>
    <ScrollView contentContainerStyle={styles.content} alwaysBounceVertical={false} showsVerticalScrollIndicator={false}>
      <Radar active={searching} center={user?.profilePic} orbit={matched?[]:online} matched={matched}/>
      <FadeIn key={matched?'matched':quick?.status||'idle'}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.copy}>{copy}</Text>
      </FadeIn>
      {busy||none?null:<View style={styles.safe}><ShieldCheck color="#FFFFFF" size={16}/><Text style={styles.safeText}>Report or skip any time. Calls are moderated.</Text></View>}
      {summary&&!busy&&!none?<Text style={styles.count}>{`${summary.available} Quick Match${summary.available===1?'':'es'} left · ${summary.dailyAllowance} free daily${summary.vipActive?' with VIP':''}`}</Text>:null}
      {/* Back here while the video never connected: leave a way out. */}
      {matched&&openedCall!==quick.callId?null
        :busy?<Button title="Cancel" onPress={cancelQuick} disabled={quickBusy} style={[styles.button,styles.cancel]}/>
        :none?<Button variant="white" icon={Gift} title="Earn more in Rewards" onPress={()=>navigation.navigate('Rewards')} style={styles.button}/>
        :<Button variant="white" title={quickBusy?'Starting…':'Start Quick Match'} accessibilityLabel="Start Quick Match" onPress={startQuick} disabled={quickBusy} style={styles.button}/>}
    </ScrollView>
  </View>;
};

// Rings ripple out from your photo while a match is searched for; Hosts who
// are free right now sit on the rings. It shrinks to fit shorter phones.
const RADAR=330;
const Radar=({active,center,orbit,matched})=>{
  const pulse=useRef(new Animated.Value(0)).current;
  const [room,setRoom]=useState(RADAR);
  useEffect(()=>{if(!active||process.env.NODE_ENV==='test'){pulse.setValue(0);return undefined;}
    const loop=Animated.loop(Animated.timing(pulse,{toValue:1,duration:1800,easing:Easing.out(Easing.ease),useNativeDriver:true}));loop.start();return()=>loop.stop();},[active,pulse]);
  const ripple={transform:[{scale:pulse.interpolate({inputRange:[0,1],outputRange:[0.4,1.15]})}],opacity:pulse.interpolate({inputRange:[0,1],outputRange:[0.5,0]})};
  const spots=[{left:21,top:56,size:58},{right:16,top:35,size:50},{right:11,bottom:54,size:62}];
  const photo=(uri,style)=><View style={[styles.me,style]}>{uri?<Image source={{uri}} style={styles.meImg}/>:<Sparkles color="#FFFFFF" size={40}/>}</View>;
  return <View style={styles.radarRoom} onLayout={e=>setRoom(e.nativeEvent.layout.height)} accessibilityLabel={active?'Matching in progress':undefined}>
    <View style={[styles.radar,{transform:[{scale:Math.min(1,room/RADAR)}]}]}>
      {[130,220,310].map(d=><View key={d} style={[styles.ring,{width:d,height:d,borderRadius:d/2}]}/>)}
      {active?<Animated.View style={[styles.ring,styles.ripple,{width:310,height:310,borderRadius:155},ripple]}/>:null}
      {matched?<FadeIn style={styles.pair}>{photo(center,styles.pairPhoto)}{photo(matched.profilePic,[styles.pairPhoto,styles.pairHost])}<View style={styles.pairBadge}><Sparkle color={COLORS.primary} fill={COLORS.primary} size={24}/></View></FadeIn>:photo(center)}
      {orbit.map((h,i)=><FadeIn key={h.uid} index={i+1} style={[styles.orbit,spots[i],{width:spots[i].size,height:spots[i].size,borderRadius:spots[i].size/2}]}><Image source={{uri:h.profilePic}} style={{width:'100%',height:'100%'}}/></FadeIn>)}
    </View>
  </View>;
};

const styles=StyleSheet.create({
  container:{flex:1,backgroundColor:'#B62A5C'},
  top:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:16,paddingBottom:4},
  topBtn:{width:42,height:42,borderRadius:14,backgroundColor:'rgba(60,8,30,0.32)',alignItems:'center',justifyContent:'center'},
  topSpace:{width:42,height:42},
  topTitle:{color:'#FFFFFF',fontSize:19,fontWeight:'800'},
  content:{flexGrow:1,paddingHorizontal:20,paddingBottom:22},
  radarRoom:{flex:1,minHeight:200,alignItems:'center',justifyContent:'center'},
  radar:{position:'absolute',width:RADAR,height:RADAR,alignItems:'center',justifyContent:'center'},
  ring:{position:'absolute',borderWidth:1.5,borderColor:'rgba(255,255,255,0.3)'},
  ripple:{borderWidth:0,backgroundColor:'rgba(255,255,255,0.35)'},
  me:{width:100,height:100,borderRadius:50,borderWidth:3,borderColor:'#FFFFFF',overflow:'hidden',alignItems:'center',justifyContent:'center',backgroundColor:'#FF9A6B'},
  meImg:{width:'100%',height:'100%'},
  orbit:{position:'absolute',borderWidth:3,borderColor:'#FFFFFF',overflow:'hidden'},
  pair:{flexDirection:'row',alignItems:'center',justifyContent:'center'},
  pairPhoto:{width:130,height:130,borderRadius:65,borderWidth:4},
  pairHost:{marginLeft:-24},
  pairBadge:{position:'absolute',bottom:-18,alignSelf:'center',left:94,width:48,height:48,borderRadius:24,backgroundColor:'#FFFFFF',alignItems:'center',justifyContent:'center'},
  title:{color:'#FFFFFF',fontSize:23,fontWeight:'800',letterSpacing:-0.3,textAlign:'center'},
  copy:{color:'#FFFFFF',fontSize:14,lineHeight:20,textAlign:'center',alignSelf:'center',maxWidth:310,marginTop:7,marginBottom:14},
  safe:{flexDirection:'row',gap:8,alignItems:'center',justifyContent:'center',marginBottom:12},
  safeText:{color:'#FFFFFF',fontSize:12.5,flexShrink:1},
  count:{color:'#FFFFFF',fontSize:13,fontWeight:'700',textAlign:'center',marginBottom:12},
  button:{height:56,borderRadius:18},
  cancel:{backgroundColor:'rgba(60,8,30,0.38)'},
});
export default MatchScreen;
