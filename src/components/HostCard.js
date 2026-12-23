import React from 'react';
import { Image, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from './ThemedText';
import {MessageCircle,Video} from 'lucide-react-native';
import {getCountryByCode} from '../data/countries';
import {useRotatingHostPhoto} from '../hooks/useRotatingHostPhoto';
import {COLORS} from '../theme/COLORS';
import {Gradient,Pressy} from './ui';
export const getHostCardLabels=host=>({showNew:false,showDemo:false,rate:Number.isSafeInteger(host.hostProfile?.videoRateCredits)&&host.hostProfile.videoRateCredits>0?`${host.hostProfile.videoRateCredits}/min`:'Rate unavailable'});
// Online Hosts get a video button; everyone else gets a message button, so the
// card itself tells a Consumer who can take a call right now.
export const hostCardAction=(host,{hasMessage=false}={})=>{
 const availability=['online','busy','offline'].includes(host?.hostStatus?.availability)?host.hostStatus.availability:'offline';
 const callable=availability==='online'&&getHostCardLabels(host||{}).rate!=='Rate unavailable';
 return {availability,kind:callable?'call':hasMessage?'message':'none'};
};
const HostCard=({host,onPress,onCallPress,onMessagePress,compact=false,autoCycle=true,fill=false})=>{
 const country=getCountryByCode(host.countryCode),{uri,onError}=useRotatingHostPhoto(host,autoCycle);
 const rate=getHostCardLabels(host).rate,{availability,kind}=hostCardAction(host,{hasMessage:Boolean(onMessagePress)});
 return <Pressy style={[styles.card,compact&&!fill&&styles.compact]} outerStyle={compact?styles.outerCompact:styles.outer} onPress={onPress} accessibilityRole="button" accessibilityLabel={`Open ${host.username} profile`}>
 {uri?<Image source={{uri}} onError={onError} style={styles.photo}/>:<View style={[styles.photo,styles.placeholder]}><Text style={styles.letter}>{host.username?.[0]||'?'}</Text></View>}
 {availability!=='offline'&&<View style={styles.status}><View style={[styles.dot,{backgroundColor:availability==='online'?COLORS.online:'#D97706'}]}/><Text style={[styles.statusText,{color:availability==='online'?'#16A34A':'#92400E'}]}>{availability==='online'?'Online':'Busy'}</Text></View>}
 {perkBadge(host)?<View style={styles.perk} accessibilityLabel={perkBadge(host).label}><Text style={styles.perkText}>{perkBadge(host).text}</Text></View>:null}
 <Gradient angle="v" colors={['rgba(0,0,0,0)','rgba(0,0,0,0.65)']} style={styles.shade}/>
 <View style={styles.info}>
  <View style={styles.text}>
   <View style={styles.nameRow}><Text style={styles.name} numberOfLines={1}>{host.username}</Text>{country?.flag?<Text style={styles.flag}>{country.flag}</Text>:null}</View>
   <Text style={styles.meta} numberOfLines={1}>{kind==='call'?rate:availability==='busy'?'In a call':availability==='online'?rate:'Offline'}</Text>
  </View>
  {kind==='call'&&<TouchableOpacity accessibilityLabel={`Video call ${host.username}, ${rate}`} disabled={!onCallPress} onPress={onCallPress} style={[styles.action,styles.call]} hitSlop={6}><Video color="white" fill="white" size={18}/></TouchableOpacity>}
  {kind==='message'&&<TouchableOpacity accessibilityLabel={`Message ${host.username}`} onPress={onMessagePress} style={[styles.action,styles.message]} hitSlop={6}><MessageCircle color={COLORS.primary} size={20}/></TouchableOpacity>}
 </View></Pressy>;
};
// Host Journey perks members can see: a league crown, Spotlight or a 7-day streak flame.
export const perkBadge=(host,now=Date.now())=>{
 const p=host?.journeyPerks;
 if(!p)return null;
 if((p.crownUntilMs||0)>now)return {text:'👑',label:'League winner'};
 if((p.spotlightUntilMs||0)>now)return {text:'✨ Spotlight',label:'In the Spotlight'};
 if(p.flame)return {text:'🔥',label:'On a streak'};
 return null;
};
const styles=StyleSheet.create({outer:{width:'48.5%',marginBottom:10},outerCompact:{width:'100%'},card:{height:236,borderRadius:16,overflow:'hidden',backgroundColor:COLORS.surface},compact:{height:300},photo:{...StyleSheet.absoluteFillObject,width:'100%',height:'100%'},placeholder:{alignItems:'center',justifyContent:'center',backgroundColor:COLORS.secondarySoft},letter:{fontSize:50,fontWeight:'900',color:COLORS.secondary},status:{position:'absolute',top:9,left:9,backgroundColor:'rgba(255,255,255,.92)',paddingHorizontal:8,paddingVertical:4,borderRadius:14,flexDirection:'row',alignItems:'center',gap:4},dot:{width:6,height:6,borderRadius:3},statusText:{fontSize:10.5,fontWeight:'700'},shade:{position:'absolute',left:0,right:0,bottom:0,height:90},info:{position:'absolute',left:0,right:0,bottom:0,paddingHorizontal:10,paddingBottom:10,flexDirection:'row',alignItems:'flex-end',gap:8},text:{flex:1,minWidth:0},nameRow:{flexDirection:'row',alignItems:'center',gap:4},name:{color:'white',fontSize:14.5,fontWeight:'700',flexShrink:1},flag:{fontSize:13},meta:{color:'rgba(255,255,255,.85)',fontSize:12,marginTop:1},action:{width:40,height:40,borderRadius:20,alignItems:'center',justifyContent:'center',shadowColor:'#000',shadowOpacity:.3,shadowRadius:12,shadowOffset:{width:0,height:4},elevation:4},call:{backgroundColor:COLORS.primary},perk:{position:'absolute',top:9,right:9,backgroundColor:'rgba(0,0,0,.55)',paddingHorizontal:8,paddingVertical:3,borderRadius:14},perkText:{color:'white',fontSize:11,fontWeight:'800'},message:{backgroundColor:COLORS.surface}});
export default HostCard;
