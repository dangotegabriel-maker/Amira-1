import React from 'react';
import { Image, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from './ThemedText';
import {MessageCircle,Video} from 'lucide-react-native';
import {getCountryByCode} from '../data/countries';
import {useRotatingHostPhoto} from '../hooks/useRotatingHostPhoto';
import {COLORS} from '../theme/COLORS';
export const getHostCardLabels=host=>({showNew:false,showDemo:false,rate:Number.isSafeInteger(host.hostProfile?.videoRateCredits)&&host.hostProfile.videoRateCredits>0?`${host.hostProfile.videoRateCredits}/min`:'Rate unavailable'});
// Online Hosts get a video button; everyone else gets a message button, so the
// card itself tells a Consumer who can take a call right now.
export const hostCardAction=(host,{hasMessage=false}={})=>{
 const availability=['online','busy','offline'].includes(host?.hostStatus?.availability)?host.hostStatus.availability:'offline';
 const callable=availability==='online'&&getHostCardLabels(host||{}).rate!=='Rate unavailable';
 return {availability,kind:callable?'call':hasMessage?'message':'none'};
};
const HostCard=({host,onPress,onCallPress,onMessagePress,compact=false,autoCycle=true})=>{
 const country=getCountryByCode(host.countryCode),{uri,onError}=useRotatingHostPhoto(host,autoCycle);
 const rate=getHostCardLabels(host).rate,{availability,kind}=hostCardAction(host,{hasMessage:Boolean(onMessagePress)});
 return <TouchableOpacity style={[styles.card,compact&&styles.compact]} onPress={onPress} activeOpacity={0.9} accessibilityLabel={`Open ${host.username} profile`}>
 {uri?<Image source={{uri}} onError={onError} style={styles.photo}/>:<View style={[styles.photo,styles.placeholder]}><Text style={styles.letter}>{host.username?.[0]||'?'}</Text></View>}
 {availability!=='offline'&&<View style={styles.status}><View style={[styles.dot,{backgroundColor:availability==='online'?COLORS.online:'#D97706'}]}/><Text style={[styles.statusText,{color:availability==='online'?COLORS.onlineText:'#92400E'}]}>{availability==='online'?'Online':'Busy'}</Text></View>}
 <View style={styles.info}>
  <View style={styles.text}>
   <View style={styles.nameRow}><Text style={styles.name} numberOfLines={1}>{host.username}</Text>{country?.flag?<Text style={styles.flag}>{country.flag}</Text>:null}</View>
   <Text style={styles.meta} numberOfLines={1}>{kind==='call'?rate:availability==='busy'?'In a call':availability==='online'?rate:'Offline'}</Text>
  </View>
  {kind==='call'&&<TouchableOpacity accessibilityLabel={`Video call ${host.username}, ${rate}`} disabled={!onCallPress} onPress={onCallPress} style={[styles.action,styles.call]} hitSlop={6}><Video color="white" size={20}/></TouchableOpacity>}
  {kind==='message'&&<TouchableOpacity accessibilityLabel={`Message ${host.username}`} onPress={onMessagePress} style={[styles.action,styles.message]} hitSlop={6}><MessageCircle color={COLORS.primary} size={20}/></TouchableOpacity>}
 </View></TouchableOpacity>;
};
const styles=StyleSheet.create({card:{width:'48.5%',height:240,borderRadius:18,overflow:'hidden',backgroundColor:COLORS.border,marginBottom:10},compact:{width:'100%',height:300},photo:{...StyleSheet.absoluteFillObject,width:'100%',height:'100%'},placeholder:{alignItems:'center',justifyContent:'center',backgroundColor:COLORS.secondarySoft},letter:{fontSize:50,fontWeight:'900',color:COLORS.secondary},status:{position:'absolute',top:10,left:10,backgroundColor:COLORS.surface,paddingHorizontal:8,paddingVertical:4,borderRadius:10,flexDirection:'row',alignItems:'center',gap:5},dot:{width:7,height:7,borderRadius:4},statusText:{fontSize:11,fontWeight:'800'},info:{position:'absolute',left:0,right:0,bottom:0,paddingHorizontal:10,paddingBottom:10,paddingTop:28,flexDirection:'row',alignItems:'flex-end',gap:8,backgroundColor:'rgba(20,14,22,.42)'},text:{flex:1,minWidth:0},nameRow:{flexDirection:'row',alignItems:'center',gap:4},name:{color:'white',fontSize:15,fontWeight:'800',flexShrink:1},flag:{fontSize:13},meta:{color:'rgba(255,255,255,.92)',fontSize:12,marginTop:2,fontWeight:'600'},action:{width:40,height:40,borderRadius:20,alignItems:'center',justifyContent:'center'},call:{backgroundColor:COLORS.primary},message:{backgroundColor:COLORS.surface}});
export default HostCard;
