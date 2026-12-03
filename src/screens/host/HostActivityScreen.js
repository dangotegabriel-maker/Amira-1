import { useActionLock } from '../../hooks/useActionLock';
import {useSessionGuard} from '../../hooks/useSessionGuard';
import React,{useCallback,useEffect,useRef,useState} from 'react';
import { ActivityIndicator, Alert, FlatList, StyleSheet, View } from 'react-native';
import { Bell, MessageCircle, Video } from 'lucide-react-native';
import { Avatar, Button, ChipBar, EmptyState, FadeIn, Pressy, useInsets } from '../../components/ui';
import { Text } from '../../components/ThemedText';
import {useFocusEffect,useIsFocused} from '@react-navigation/native';
import {useUser} from '../../context/UserContext';
import {isApprovedHost} from '../../models/userModel';
import {hostActivityService} from '../../services/hostActivityService';
import {COLORS} from '../../theme/COLORS';
import {sponsoredInviteService} from '../../services/sponsoredInviteService';
import {formatCallDuration,formatCallHistoryTime} from '../../utils/callHistory';
const {ACTIVITY_TABS}=require('../../../functions/src/hostActivityDomain');
const EMPTY={All:'No activity yet.',Visitors:'No profile visitors yet.',Likes:'No likes yet.',Followers:'No followers yet.',Gifts:'No gift activity yet.',Calls:'No calls yet.'};
export const activityRelativeTime=(timestamp,now)=>formatCallHistoryTime(timestamp,now)||'';
const description=event=>event.type==='Visitors'?'Viewed your profile':event.type==='Likes'?'Liked your profile':event.type==='Followers'?'Followed you':event.type==='Gifts'?`${event.giftName} · ${event.earningCreditsEquivalent} pending credit equivalent`:`Video call \u00b7 ${formatCallDuration(event.durationSeconds)}`;
const ActivityRow=({event,now,navigation})=>{
 const focused=useIsFocused();const current=useSessionGuard(`${event.id}:${event.actor.uid}`,focused);const runAction=useActionLock(current);
 const [failed,setFailed]=useState(false);
 const [inviting,setInviting]=useState(false);
 useEffect(()=>{setInviting(false);},[current]);
 useEffect(()=>setFailed(false),[event.actor.uid,event.actor.profilePic]);
 const invite=()=>runAction('invite',async()=>{if(!current()||inviting||!event.canInteract)return;setInviting(true);try{const value=await sponsoredInviteService.send(event.actor.uid,'activity');if(!current())return;Alert.alert(value.idempotent?'Invite already pending':'Invite sent',`${value.sponsoredSeconds} sponsored connected seconds.`);}catch(e){if(current())Alert.alert('Unable to invite',e.message);}finally{if(current())setInviting(false)}});
 return <View style={styles.row} testID={`activity-${event.id}`}><Pressy accessibilityLabel={`Open ${event.actor.username} profile`} disabled={!event.canOpenProfile} outerStyle={{flex:1,minWidth:0}} style={styles.identity} onPress={()=>navigation.navigate('UserProfile',{userId:event.actor.uid})}>
 <Avatar uri={event.actor.profilePic&&!failed?event.actor.profilePic:null} name={event.actor.username} size={46}/>
 <View style={{flex:1,minWidth:0}}><Text style={styles.name} numberOfLines={1}>{event.actor.username}</Text><Text style={styles.detail} numberOfLines={1}>{description(event)}</Text><Text style={styles.time}>{activityRelativeTime(event.timestampMs,now)}</Text></View></Pressy>
 <View style={styles.actions}><Pressy disabled={!event.canInteract} accessibilityLabel={`Message ${event.actor.username}`} accessibilityState={{disabled:!event.canInteract}} style={[styles.iconBtn,!event.canInteract&&styles.disabled]} onPress={()=>navigation.navigate('ChatDetail',{userId:event.actor.uid,name:event.actor.username})}><MessageCircle color={COLORS.text} size={16}/></Pressy><Pressy disabled={!event.canInteract||inviting} accessibilityLabel={`Invite ${event.actor.username}`} accessibilityState={{disabled:!event.canInteract||inviting}} style={[styles.invite,!event.canInteract&&styles.disabled]} onPress={invite}><Video color="#FFFFFF" fill="#FFFFFF" size={13}/><Text style={styles.inviteText}>{inviting?'Inviting…':'Invite'}</Text></Pressy></View></View>;
};
const HostActivityScreen=({navigation,initialTab='All'})=>{
 const {user}=useUser(),approved=isApprovedHost(user),focused=useIsFocused();
 const [tab,setTab]=useState(initialTab),[events,setEvents]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(false),[now,setNow]=useState(Date.now());
 const version=useRef(0);const insets=useInsets();
 const load=useCallback(async()=>{if(!approved)return;const request=++version.current;setLoading(true);setError(false);try{const value=await hostActivityService.list(tab);if(request===version.current)setEvents(value.events);}catch(e){if(request===version.current){setEvents([]);setError(true);}}finally{if(request===version.current)setLoading(false);}},[user?.uid,approved,tab]);
 useFocusEffect(useCallback(()=>{load();return()=>{version.current++;};},[load]));
 useEffect(()=>{if(!focused||!approved)return undefined;setNow(Date.now());const timer=setInterval(()=>setNow(Date.now()),60000);return()=>clearInterval(timer);},[focused,approved]);
 if(!approved)return null;
 const showTitle=initialTab==='All';
 return <View style={[styles.container,showTitle&&{paddingTop:insets.top+8}]}>{showTitle?<Text style={styles.title}>Activity</Text>:null}<View style={styles.tabs}><ChipBar role="tab" options={ACTIVITY_TABS} value={tab} onChange={setTab}/></View>
 {loading?<View style={styles.center}><ActivityIndicator color={COLORS.primary}/><Text style={styles.detail}>Loading activity...</Text></View>:error?<View style={styles.center}><Text style={styles.detail}>Activity could not be loaded.</Text><Button small variant="ghost" title="Try Again" onPress={load} style={{paddingHorizontal:20}}/></View>:<FlatList data={events} keyExtractor={event=>event.id} contentContainerStyle={styles.list} refreshing={loading} onRefresh={load} renderItem={({item,index})=><FadeIn index={index}><ActivityRow event={item} now={now} navigation={navigation}/></FadeIn>} ListEmptyComponent={<EmptyState icon={Bell} title={EMPTY[tab]}/>} ListFooterComponent={events.length?<Text style={styles.footer}>Recent activity</Text>:null}/>}</View>;
};
const styles=StyleSheet.create({container:{flex:1,backgroundColor:COLORS.background},title:{fontSize:26,fontWeight:'800',color:COLORS.text,paddingHorizontal:18,paddingBottom:12},tabs:{paddingHorizontal:18,marginBottom:6},list:{paddingHorizontal:18,paddingBottom:30,flexGrow:1},center:{flex:1,alignItems:'center',justifyContent:'center',padding:28,gap:16},row:{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:11,borderBottomWidth:1,borderBottomColor:COLORS.border},identity:{flexDirection:'row',alignItems:'center',gap:12},name:{fontWeight:'700',color:COLORS.text,fontSize:15},detail:{color:COLORS.textSecondary,marginTop:2,fontSize:12.5},time:{color:COLORS.textSecondary,fontSize:11,marginTop:2},actions:{flexDirection:'row',alignItems:'center',gap:8},iconBtn:{width:34,height:34,borderRadius:12,backgroundColor:COLORS.surface,alignItems:'center',justifyContent:'center'},disabled:{opacity:0.4},invite:{flexDirection:'row',alignItems:'center',gap:5,height:34,paddingHorizontal:12,borderRadius:999,backgroundColor:COLORS.primary},inviteText:{fontWeight:'700',color:'#FFFFFF',fontSize:12.5},footer:{textAlign:'center',fontSize:11,color:COLORS.textSecondary,marginTop:10}});
export default HostActivityScreen;
