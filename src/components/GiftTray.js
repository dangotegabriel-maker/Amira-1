import { useUser } from '../context/UserContext';
import {rechargeHint} from '../utils/paymentsConfig';
import {useSessionGuard} from '../hooks/useSessionGuard';
import React,{useEffect,useMemo,useState} from 'react';
import { ActivityIndicator, Alert, Dimensions, FlatList, StyleSheet, View } from 'react-native';
import { FadeIn, Pressy, Sheet } from './ui';
import { Text } from './ThemedText';
import {Coins,Lock,X} from 'lucide-react-native';
import {useNavigation} from '@react-navigation/native';
import {COLORS} from '../theme/COLORS';
import {giftService} from '../services/giftService';
import GiftBurst from './GiftBurst';
import GiftArt,{TIER_STYLE,tierOf} from './GiftArt';
const PAGE_SIZE=8;
const TIER_LABEL={sweet:'SWEET',luxe:'LUXE',royal:'ROYAL',legendary:'LEGENDARY'};
const {STARTER_GIFTS}=require('../../shared/giftCatalog');
// When the server catalogue is not switched on yet, still show the Gifts and
// their prices so people can see what is coming; tapping explains why.
// Same rule as the server: Amira Level first, then the bond with this host.
const lockOf=(gift,{level=0,bond=0})=>(gift.minLevel||0)>level?{reason:'level_required',requiredLevel:gift.minLevel}:(gift.minBond||0)>bond?{reason:'bond_required',requiredBond:gift.minBond}:null;
const lockTag=lock=>lock?.reason==='level_required'?`Lv ${lock.requiredLevel}`:lock?`Bond ${lock.requiredBond}`:'';
const PREVIEW_GIFTS=STARTER_GIFTS.map(({economicsVersion,enabled,...g})=>({...g,asset:{...g.asset}}));

const GiftTray=({visible,onClose,hostUid,source='messages',callId,onGiftSent})=>{
 const {authenticatedSession,user}=useUser();
 const current=useSessionGuard(`${hostUid}:${source}:${callId||''}`,visible);
 const owner=useMemo(()=>({lock:false,pending:null}),[authenticatedSession,hostUid,source,callId]);
 const navigation=useNavigation(),[state,setState]=useState({loading:true,available:false,gifts:[],preview:false,level:null,bond:null}),[sending,setSending]=useState(null),[burst,setBurst]=useState(null);
 useEffect(()=>{setSending(null);},[current]);
 useEffect(()=>{if(!visible)return;let active=true;setState({loading:true,available:false,gifts:[],preview:false,level:null,bond:null});const preview={loading:false,available:true,gifts:PREVIEW_GIFTS,preview:true,level:null,bond:null};giftService.catalog(hostUid).then(value=>{if(!active||!current())return;const live=value.available===true&&value.gifts?.length;setState(live?{loading:false,available:true,gifts:value.gifts,preview:false,level:value.level||null,bond:value.bond||null}:preview);}).catch(()=>{if(active&&current())setState(preview);});return()=>{active=false;};},[visible,current,hostUid]);
 const explainLock=gift=>{const lock=gift.locked;if(!lock)return;const goTop=[{text:'View Recharge',onPress:()=>{if(!current())return;onClose();navigation.navigate('RechargeHub');}},{text:'OK',style:'cancel'}];
  if(lock.reason==='level_required'){const lv=state.level,away=lv&&lv.nextLevel===lock.requiredLevel?` You are ${lv.creditsToNext.toLocaleString()} Credits away.`:'';Alert.alert(`${gift.name} unlocks at Level ${lock.requiredLevel}`,`Your Amira Level grows with every Credit you buy.${away}`,goTop);}
  else Alert.alert(`${gift.name} unlocks at Bond ${lock.requiredBond}`,'Your bond with this host grows when you chat back and forth, and with every Gift and paid call minute with them. Bond Gifts only work with the host you unlocked them with.',[{text:'OK'}]);};
 const send=async selected=>{if(selected.locked){explainLock(selected);return;}if(state.preview){Alert.alert('Gifts are almost ready',`${selected.name} costs ${selected.priceCredits} Credits. Sending Gifts switches on with the next server update.`);return;}const gift={...selected,asset:selected.asset?{...selected.asset}:undefined};if(!current()||owner.lock||!hostUid)return;const request=owner.pending?.giftId===gift.giftId?owner.pending:{giftId:gift.giftId,requestId:giftService.requestId()};owner.lock=request;owner.pending=request;setSending(gift.giftId);try{const result=await giftService.send({hostUid,giftId:gift.giftId,source,requestId:request.requestId,...(callId?{callId}:{})});if(owner.pending===request)owner.pending=null;if(!current())return;setBurst(gift);if(result?.bond)setState(prev=>({...prev,bond:result.bond,gifts:prev.level?prev.gifts.map(g=>({...g,locked:lockOf(g,{level:prev.level.level,bond:result.bond.level})})):prev.gifts}));onGiftSent?.(gift,result);}catch(error){if(!current())return;if(['level_required','bond_required'].includes(error.details?.reason))explainLock({...gift,locked:error.details});else if(error.details?.reason==='insufficient_purchased_credits')Alert.alert('More purchased Credits needed',`Bonus and legacy Credits cannot be used for Gifts. ${rechargeHint()}`,[{text:'View Recharge',onPress:()=>{if(!current())return;onClose();navigation.navigate('RechargeHub');}},{text:'Cancel',style:'cancel'}]);else if(error.details?.reason==='inactive_video_call')Alert.alert('Gift not sent','This Video Call is no longer active.');else Alert.alert('Gift not confirmed','The result could not be confirmed. Retry the same Gift to check the same request.');}finally{if(owner.lock===request)owner.lock=false;if(current())setSending(null);}};
 const credits=Number(user?.wallet?.creditBalance);
 const [selectedId,setSelectedId]=useState(null),[page,setPage]=useState(0),[pageWidth,setPageWidth]=useState(()=>Math.max(0,(Dimensions.get('window')?.width||360)-40));
 const pages=useMemo(()=>{const out=[];for(let n=0;n<state.gifts.length;n+=PAGE_SIZE)out.push(state.gifts.slice(n,n+PAGE_SIZE));return out;},[state.gifts]);
 useEffect(()=>{if(visible){setPage(0);setSelectedId(null);}},[visible]);
 const selected=state.gifts.find(g=>g.giftId===selectedId)||null;
 const pageTier=pages[page]?.length?TIER_LABEL[tierOf(pages[page][pages[page].length-1])]:'';
 const onScroll=e=>{if(!pageWidth)return;const next=Math.round(e.nativeEvent.contentOffset.x/pageWidth);if(next!==page)setPage(next);};
 return <><Sheet visible={visible} onClose={onClose} style={styles.card}>
  <View style={styles.header}><View><Text style={styles.title}>Send a gift</Text>{pageTier?<Text style={styles.tierText}>{pageTier}</Text>:null}</View>
   <View style={styles.headRight}>
    {source!=='video_call'?<Pressy accessibilityLabel="Top up" style={styles.top} onPress={()=>{onClose();navigation.navigate('RechargeHub');}}><Text style={styles.topText}>Top up</Text></Pressy>:null}
    <Pressy accessibilityLabel="Close Gifts" onPress={onClose} style={styles.close}><X color={COLORS.text} size={18}/></Pressy></View></View>
  {!state.loading&&state.level?<View style={styles.standing} accessibilityLabel={`Your level ${state.level.level}${state.bond?`, bond ${state.bond.level}`:''}`}>
   <View style={styles.standRow}><Text style={styles.standText}>⭐ Your level {state.level.level}</Text><Text style={styles.standHint}>{state.level.nextLevel?`Lv ${state.level.nextLevel} in ${state.level.creditsToNext.toLocaleString()} Credits`:'Top level'}</Text></View>
   <View style={styles.bar}><View style={[styles.barFill,{width:`${state.level.nextAt?Math.min(100,Math.round(100*state.level.qualifyingCredits/state.level.nextAt)):100}%`}]}/></View>
   {state.bond?<><View style={[styles.standRow,{marginTop:10}]}><Text style={styles.standText}>💗 Bond: {state.bond.name}</Text><Text style={styles.standHint}>{state.bond.nextLevel?`${state.bond.nextName} in ${(state.bond.nextAt-state.bond.points).toLocaleString()}`:'Highest bond'}</Text></View>
   <View style={styles.bar}><View style={[styles.barFill,styles.bondFill,{width:`${state.bond.nextAt?Math.min(100,Math.round(100*state.bond.points/state.bond.nextAt)):100}%`}]}/></View></>:null}
  </View>:null}
  {state.loading?<ActivityIndicator color={COLORS.primary} style={{marginVertical:60}}/>:!state.available||!state.gifts.length?<Text style={styles.empty}>Gifts are currently unavailable.</Text>:<View onLayout={e=>{const w=e.nativeEvent.layout.width;if(w>0)setPageWidth(w);}}>
   {pageWidth?<FlatList horizontal pagingEnabled showsHorizontalScrollIndicator={false} data={pages} keyExtractor={(_,n)=>`page-${n}`} onScroll={onScroll} scrollEventThrottle={32}
    getItemLayout={(_,n)=>({length:pageWidth,offset:pageWidth*n,index:n})}
    renderItem={({item:giftsOnPage})=><View style={[styles.page,{width:pageWidth}]}>{giftsOnPage.map((item,index)=>{const on=selectedId===item.giftId,tier=tierOf(item);return <FadeIn key={item.giftId} index={index} style={styles.cell}>
     <Pressy disabled={Boolean(sending)} scaleTo={0.92} accessibilityRole="button" accessibilityState={{selected:on}} accessibilityLabel={`${item.name}, ${item.priceCredits} Credits${item.locked?`, locked until ${lockTag(item.locked)}`:''}`} style={[styles.gift,item.minBond?styles.bondGift:null,on&&{borderColor:TIER_STYLE[tier].frame,backgroundColor:'rgba(255,255,255,0.06)'}]} onPress={()=>setSelectedId(item.giftId)}>
      <View style={item.locked?styles.dim:null}><GiftArt gift={item} size={58}/></View>
      {item.locked?<View style={[styles.lockTag,item.locked.reason==='bond_required'&&styles.lockBond]}><Lock size={8} color="#FFFFFF"/><Text style={styles.lockText}>{lockTag(item.locked)}</Text></View>:item.minBond?<View style={[styles.lockTag,styles.lockBond]}><Text style={styles.lockText}>💗 Bond</Text></View>:null}
      <Text numberOfLines={1} style={[styles.name,item.locked&&styles.dim]}>{item.name}</Text>
      <View style={styles.price}><Coins size={11} color={COLORS.secondary}/><Text style={[styles.priceText,{color:TIER_STYLE[tier].label}]}>{item.priceCredits.toLocaleString()}</Text></View>
      {sending===item.giftId?<ActivityIndicator size="small" color={COLORS.primary} style={styles.spin}/>:null}
     </Pressy></FadeIn>;})}</View>}/>:null}
   {pages.length>1?<View style={styles.dots}>{pages.map((_,n)=><View key={n} style={[styles.dot,n===page&&styles.dotOn]}/>)}</View>:null}
  </View>}
  <View style={styles.footer}>
   <View style={styles.bal}><Coins size={16} color={COLORS.secondary}/><Text style={styles.balText}>{Number.isFinite(credits)?credits.toLocaleString():'—'}</Text></View>
   <Pressy accessibilityRole="button" accessibilityLabel="Send gift" disabled={!selected||Boolean(sending)} outerStyle={{flex:1}} style={[styles.send,(!selected||sending)&&styles.sendOff]} onPress={()=>selected&&send(selected)}>
    {sending?<ActivityIndicator color="#1A1208"/>:<Text style={styles.sendText}>{selected?.locked?`🔒 Unlocks at ${selected.locked.reason==='level_required'?'Level':'Bond'} ${selected.locked.requiredLevel||selected.locked.requiredBond}`:selected?`Send ${selected.name} · ${selected.priceCredits.toLocaleString()}`:'Pick a gift'}</Text>}
   </Pressy>
  </View>
  {state.preview?<Text style={styles.hint}>Preview prices. Sending switches on with the next server update.</Text>:null}
 </Sheet><GiftBurst gift={burst} onDone={()=>setBurst(null)}/></>;
};
const styles=StyleSheet.create({card:{maxHeight:'78%'},header:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:12},headRight:{flexDirection:'row',alignItems:'center',gap:8},title:{fontSize:18,fontWeight:'800',color:COLORS.text},tierText:{fontSize:12,fontWeight:'700',color:COLORS.textSecondary,marginTop:2,letterSpacing:0.6},top:{backgroundColor:COLORS.primary,borderRadius:999,paddingHorizontal:12,paddingVertical:6},topText:{color:'#FFFFFF',fontWeight:'800',fontSize:12},close:{width:32,height:32,borderRadius:16,backgroundColor:COLORS.surface,alignItems:'center',justifyContent:'center'},empty:{color:COLORS.textSecondary,textAlign:'center',marginVertical:50,fontSize:15},page:{flexDirection:'row',flexWrap:'wrap',rowGap:8},cell:{width:'25%',paddingHorizontal:4},gift:{alignItems:'center',paddingTop:8,paddingBottom:8,borderRadius:16,backgroundColor:COLORS.surface,borderWidth:1.5,borderColor:'transparent'},name:{fontSize:11,fontWeight:'700',color:COLORS.text,marginTop:2},price:{flexDirection:'row',alignItems:'center',gap:3,marginTop:2},priceText:{fontSize:12,fontWeight:'800'},spin:{position:'absolute',top:6,right:6},dots:{flexDirection:'row',justifyContent:'center',gap:6,marginTop:12},dot:{width:6,height:6,borderRadius:3,backgroundColor:COLORS.border},dotOn:{width:18,backgroundColor:COLORS.secondary},footer:{flexDirection:'row',alignItems:'center',gap:10,marginTop:14},bal:{flexDirection:'row',alignItems:'center',gap:6,backgroundColor:COLORS.surface,borderRadius:14,paddingHorizontal:14,height:50},balText:{color:COLORS.secondary,fontWeight:'800',fontSize:15},send:{height:50,borderRadius:14,backgroundColor:COLORS.secondary,alignItems:'center',justifyContent:'center',paddingHorizontal:12},sendOff:{opacity:0.45},sendText:{color:'#1A1208',fontWeight:'800',fontSize:15},hint:{color:COLORS.textSecondary,fontSize:12,textAlign:'center',marginTop:10},standing:{backgroundColor:COLORS.surfaceAlt,borderRadius:14,paddingHorizontal:12,paddingVertical:10,marginBottom:12},standRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8},standText:{color:COLORS.text,fontWeight:'800',fontSize:13},standHint:{color:COLORS.textSecondary,fontWeight:'700',fontSize:12,flexShrink:1,textAlign:'right'},bar:{height:6,borderRadius:3,backgroundColor:COLORS.border,overflow:'hidden',marginTop:6},barFill:{height:'100%',backgroundColor:COLORS.secondary,borderRadius:3},bondFill:{backgroundColor:COLORS.primary},dim:{opacity:0.35},bondGift:{backgroundColor:COLORS.primarySoft},lockTag:{position:'absolute',top:4,right:4,flexDirection:'row',alignItems:'center',gap:2,backgroundColor:'rgba(0,0,0,0.7)',borderRadius:7,paddingHorizontal:4,paddingVertical:1},lockBond:{backgroundColor:COLORS.primary},lockText:{color:'#FFFFFF',fontSize:9,fontWeight:'800'}});
export default GiftTray;
