import { useUser } from '../context/UserContext';
import {rechargeHint} from '../utils/paymentsConfig';
import {useSessionGuard} from '../hooks/useSessionGuard';
import React,{useEffect,useMemo,useState} from 'react';
import { ActivityIndicator, Alert, FlatList, StyleSheet, View } from 'react-native';
import { FadeIn, Pressy, Sheet } from './ui';
import { Text } from './ThemedText';
import {Coins,X} from 'lucide-react-native';
import {useNavigation} from '@react-navigation/native';
import {COLORS} from '../theme/COLORS';
import {giftService} from '../services/giftService';
import GiftBurst from './GiftBurst';
const {STARTER_GIFTS}=require('../../shared/giftCatalog');
// When the server catalogue is not switched on yet, still show the Gifts and
// their prices so people can see what is coming; tapping explains why.
const PREVIEW_GIFTS=STARTER_GIFTS.map(({economicsVersion,enabled,...g})=>({...g,asset:{...g.asset}}));

const GiftTray=({visible,onClose,hostUid,source='messages',callId,onGiftSent})=>{
 const {authenticatedSession,user}=useUser();
 const current=useSessionGuard(`${hostUid}:${source}:${callId||''}`,visible);
 const owner=useMemo(()=>({lock:false,pending:null}),[authenticatedSession,hostUid,source,callId]);
 const navigation=useNavigation(),[state,setState]=useState({loading:true,available:false,gifts:[],preview:false}),[sending,setSending]=useState(null),[burst,setBurst]=useState(null);
 useEffect(()=>{setSending(null);},[current]);
 useEffect(()=>{if(!visible)return;let active=true;setState({loading:true,available:false,gifts:[],preview:false});const preview={loading:false,available:true,gifts:PREVIEW_GIFTS,preview:true};giftService.catalog().then(value=>{if(!active||!current())return;const live=value.available===true&&value.gifts?.length;setState(live?{loading:false,available:true,gifts:value.gifts,preview:false}:preview);}).catch(()=>{if(active&&current())setState(preview);});return()=>{active=false;};},[visible,current]);
 const send=async selected=>{if(state.preview){Alert.alert('Gifts are almost ready',`${selected.name} costs ${selected.priceCredits} Credits. Sending Gifts switches on with the next server update.`);return;}const gift={...selected,asset:selected.asset?{...selected.asset}:undefined};if(!current()||owner.lock||!hostUid)return;const request=owner.pending?.giftId===gift.giftId?owner.pending:{giftId:gift.giftId,requestId:giftService.requestId()};owner.lock=request;owner.pending=request;setSending(gift.giftId);try{const result=await giftService.send({hostUid,giftId:gift.giftId,source,requestId:request.requestId,...(callId?{callId}:{})});if(owner.pending===request)owner.pending=null;if(!current())return;setBurst(gift);onGiftSent?.(gift,result);}catch(error){if(!current())return;if(error.details?.reason==='insufficient_purchased_credits')Alert.alert('More purchased Credits needed',`Bonus and legacy Credits cannot be used for Gifts. ${rechargeHint()}`,[{text:'View Recharge',onPress:()=>{if(!current())return;onClose();navigation.navigate('RechargeHub');}},{text:'Cancel',style:'cancel'}]);else if(error.details?.reason==='inactive_video_call')Alert.alert('Gift not sent','This Video Call is no longer active.');else Alert.alert('Gift not confirmed','The result could not be confirmed. Retry the same Gift to check the same request.');}finally{if(owner.lock===request)owner.lock=false;if(current())setSending(null);}};
 const credits=Number(user?.wallet?.creditBalance);
 return <><Sheet visible={visible} onClose={onClose} style={styles.card}>
  <View style={styles.header}><Text style={styles.title}>Send a gift</Text>
   <View style={styles.headRight}>{Number.isFinite(credits)?<View style={styles.bal}><Coins size={14} color={COLORS.secondary}/><Text style={styles.balText}>{credits.toLocaleString()}</Text></View>:null}
    {source!=='video_call'?<Pressy accessibilityLabel="Top up" style={styles.top} onPress={()=>{onClose();navigation.navigate('RechargeHub');}}><Text style={styles.topText}>Top up</Text></Pressy>:null}
    <Pressy accessibilityLabel="Close Gifts" onPress={onClose} style={styles.close}><X color={COLORS.text} size={18}/></Pressy></View></View>
  {state.loading?<ActivityIndicator color={COLORS.primary} style={{marginVertical:40}}/>:!state.available||!state.gifts.length?<Text style={styles.empty}>Gifts are currently unavailable.</Text>:<FlatList style={{flexGrow:0,flexShrink:1}} showsVerticalScrollIndicator={false} data={state.gifts} keyExtractor={item=>item.giftId} numColumns={4} columnWrapperStyle={{gap:8}} contentContainerStyle={{gap:8}} renderItem={({item,index})=><FadeIn index={index} style={{flex:1,maxWidth:'23.5%'}}><Pressy disabled={Boolean(sending)} scaleTo={0.9} accessibilityLabel={`${item.name}, ${item.priceCredits} Credits`} style={[styles.gift,sending===item.giftId&&styles.giftOn]} onPress={()=>send(item)}><Text style={styles.emoji}>{item.asset?.kind==='emoji'?item.asset.key:'🎁'}</Text><Text numberOfLines={1} style={styles.name}>{item.name}</Text><View style={styles.price}><Coins size={11} color={COLORS.secondary}/><Text style={styles.priceText}>{item.priceCredits}</Text></View>{sending===item.giftId?<ActivityIndicator size="small" color={COLORS.primary} style={styles.spin}/>:null}</Pressy></FadeIn>}/>}
  <Text style={styles.hint}>{state.preview?'Preview prices. Sending switches on with the next server update.':'Tap a gift to send it. Gifts use purchased Credits.'}</Text>
 </Sheet><GiftBurst gift={burst} onDone={()=>setBurst(null)}/></>;
};
const styles=StyleSheet.create({card:{maxHeight:'62%'},header:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:14},headRight:{flexDirection:'row',alignItems:'center',gap:8},title:{fontSize:17,fontWeight:'800',color:COLORS.text},bal:{flexDirection:'row',alignItems:'center',gap:4},balText:{color:COLORS.secondary,fontWeight:'700'},top:{backgroundColor:COLORS.primary,borderRadius:999,paddingHorizontal:10,paddingVertical:4},topText:{color:'#FFFFFF',fontWeight:'800',fontSize:12},close:{width:30,height:30,borderRadius:15,backgroundColor:COLORS.surface,alignItems:'center',justifyContent:'center'},empty:{color:COLORS.textSecondary,textAlign:'center',marginVertical:50,fontSize:15},gift:{alignItems:'center',paddingVertical:10,borderRadius:14,backgroundColor:COLORS.surface,borderWidth:1.5,borderColor:'transparent'},giftOn:{borderColor:COLORS.primary,backgroundColor:COLORS.primarySoft},emoji:{fontSize:30},name:{fontSize:11.5,fontWeight:'700',color:COLORS.text,marginTop:4},price:{flexDirection:'row',alignItems:'center',gap:3,marginTop:1},priceText:{fontSize:11,fontWeight:'700',color:COLORS.textSecondary},spin:{position:'absolute',top:6,right:6},hint:{color:COLORS.textSecondary,fontSize:12,textAlign:'center',marginTop:12}});
export default GiftTray;
