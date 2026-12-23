import { useUser } from '../context/UserContext';
import {rechargeHint} from '../utils/paymentsConfig';
import {useSessionGuard} from '../hooks/useSessionGuard';
import React,{useEffect,useMemo,useState} from 'react';
import { ActivityIndicator, Alert, Dimensions, FlatList, StyleSheet, View } from 'react-native';
import { FadeIn, Pressy, Sheet } from './ui';
import { Text } from './ThemedText';
import {Coins,Lock,Plus,X} from 'lucide-react-native';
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
// Same rule as the server: VIP-only Gifts need VIP, then Amira Level, then the
// bond with this host.
const lockOf=(gift,{level=0,bond=0,vip=false})=>gift.vipOnly?(vip?null:{reason:'vip_required'}):(gift.minLevel||0)>level?{reason:'level_required',requiredLevel:gift.minLevel}:(gift.minBond||0)>bond?{reason:'bond_required',requiredBond:gift.minBond}:null;
const lockTag=lock=>lock?.reason==='vip_required'?'VIP':lock?.reason==='level_required'?`Lv.${lock.requiredLevel}`:lock?`Bond ${lock.requiredBond}`:'';
const lockLine=(gift,lock)=>lock?.reason==='vip_required'?`${gift.name} is a VIP gift`:lock?.reason==='level_required'?`${gift.name} unlocks at Level ${lock.requiredLevel}`:lock?`${gift.name} unlocks at Bond ${lock.requiredBond}`:'';
const PREVIEW_GIFTS=STARTER_GIFTS.map(({economicsVersion,enabled,...g})=>({...g,asset:{...g.asset}}));

const GiftTray=({visible,onClose,hostUid,source='messages',callId,onGiftSent})=>{
 const {authenticatedSession,user}=useUser();
 const current=useSessionGuard(`${hostUid}:${source}:${callId||''}`,visible);
 const owner=useMemo(()=>({lock:false,pending:null}),[authenticatedSession,hostUid,source,callId]);
 const navigation=useNavigation(),[state,setState]=useState({loading:true,available:false,gifts:[],preview:false,level:null,bond:null,vip:false}),[sending,setSending]=useState(null),[burst,setBurst]=useState(null);
 useEffect(()=>{setSending(null);},[current]);
 useEffect(()=>{if(!visible)return;let active=true;setState({loading:true,available:false,gifts:[],preview:false,level:null,bond:null,vip:false});const preview={loading:false,available:true,gifts:PREVIEW_GIFTS,preview:true,level:null,bond:null,vip:false};giftService.catalog(hostUid).then(value=>{if(!active||!current())return;const live=value.available===true&&value.gifts?.length;setState(live?{loading:false,available:true,gifts:value.gifts,preview:false,level:value.level||null,bond:value.bond||null,vip:value.vip===true}:preview);}).catch(()=>{if(active&&current())setState(preview);});return()=>{active=false;};},[visible,current,hostUid]);
 const explainLock=gift=>{const lock=gift.locked;if(!lock)return;const goTop=[{text:'View Recharge',onPress:()=>{if(!current())return;onClose();navigation.navigate('RechargeHub');}},{text:'OK',style:'cancel'}];
  if(lock.reason==='vip_required')Alert.alert(`${gift.name} is a VIP gift`,'Any Amira VIP plan unlocks VIP gifts. Without VIP, pick a bigger gift instead.',source==='video_call'?[{text:'OK'}]:[{text:'See VIP',onPress:()=>{if(!current())return;onClose();navigation.navigate('VipInfo');}},{text:'OK',style:'cancel'}]);
  else if(lock.reason==='level_required'){const lv=state.level,away=lv&&lv.nextLevel===lock.requiredLevel?` You are ${lv.creditsToNext.toLocaleString()} XP away.`:'';Alert.alert(`${gift.name} unlocks at Level ${lock.requiredLevel}`,`Your Amira Level grows with your daily goals and every Credit you buy.${away}`,goTop);}
  else Alert.alert(`${gift.name} unlocks at Bond ${lock.requiredBond}`,'Your bond with this host grows when you chat back and forth, and with every Gift and paid call minute with them. Bond Gifts only work with the host you unlocked them with.',[{text:'OK'}]);};
 const send=async selected=>{if(selected.locked){explainLock(selected);return;}if(state.preview){Alert.alert('Gifts are almost ready',`${selected.name} costs ${selected.priceCredits} Credits. Sending Gifts switches on with the next server update.`);return;}const gift={...selected,asset:selected.asset?{...selected.asset}:undefined};if(!current()||owner.lock||!hostUid)return;const request=owner.pending?.giftId===gift.giftId?owner.pending:{giftId:gift.giftId,requestId:giftService.requestId()};owner.lock=request;owner.pending=request;setSending(gift.giftId);try{const result=await giftService.send({hostUid,giftId:gift.giftId,source,requestId:request.requestId,...(callId?{callId}:{})});if(owner.pending===request)owner.pending=null;if(!current())return;setBurst(gift);if(result?.bond)setState(prev=>({...prev,bond:result.bond,gifts:prev.level?prev.gifts.map(g=>({...g,locked:lockOf(g,{level:prev.level.level,bond:result.bond.level,vip:prev.vip})})):prev.gifts}));onGiftSent?.(gift,result);}catch(error){if(!current())return;if(['vip_required','level_required','bond_required'].includes(error.details?.reason))explainLock({...gift,locked:error.details});else if(error.details?.reason==='insufficient_purchased_credits')Alert.alert('More purchased Credits needed',`Bonus and legacy Credits cannot be used for Gifts. ${rechargeHint()}`,[{text:'View Recharge',onPress:()=>{if(!current())return;onClose();navigation.navigate('RechargeHub');}},{text:'Cancel',style:'cancel'}]);else if(error.details?.reason==='inactive_video_call')Alert.alert('Gift not sent','This Video Call is no longer active.');else Alert.alert('Gift not confirmed','The result could not be confirmed. Retry the same Gift to check the same request.');}finally{if(owner.lock===request)owner.lock=false;if(current())setSending(null);}};
 const credits=Number(user?.wallet?.creditBalance);
 const [selectedId,setSelectedId]=useState(null),[page,setPage]=useState(0),[pageWidth,setPageWidth]=useState(()=>Math.max(0,(Dimensions.get('window')?.width||360)-40));
 const pages=useMemo(()=>{const out=[];for(let n=0;n<state.gifts.length;n+=PAGE_SIZE)out.push(state.gifts.slice(n,n+PAGE_SIZE));return out;},[state.gifts]);
 useEffect(()=>{if(visible){setPage(0);setSelectedId(null);}},[visible]);
 const selected=state.gifts.find(g=>g.giftId===selectedId)||null;
 const pageTier=pages[page]?.length?TIER_LABEL[tierOf(pages[page][pages[page].length-1])]:'';
 const onScroll=e=>{if(!pageWidth)return;const next=Math.round(e.nativeEvent.contentOffset.x/pageWidth);if(next!==page)setPage(next);};
 const topUp=source!=='video_call'?()=>{onClose();navigation.navigate('RechargeHub');}:null;
 return <><Sheet visible={visible} onClose={onClose} style={styles.card}>
  <View style={styles.header}><View><Text style={styles.title}>Gifts</Text>{pageTier?<Text style={styles.tierText}>{pageTier}</Text>:null}</View>
   <View style={styles.headRight}>
    <Pressy accessibilityRole="button" accessibilityLabel={topUp?'Top up':`Balance ${Number.isFinite(credits)?credits:0} Credits`} disabled={!topUp} onPress={topUp||undefined} style={styles.bal}>
     <Coins size={15} color={COLORS.secondary}/><Text style={styles.balText}>{Number.isFinite(credits)?credits.toLocaleString():'—'}</Text>
     {topUp?<View style={styles.plus}><Plus size={13} color="#FFFFFF"/></View>:null}
    </Pressy>
    <Pressy accessibilityLabel="Close Gifts" onPress={onClose} style={styles.close}><X color={COLORS.text} size={18}/></Pressy></View></View>
  {!state.loading&&state.level?<View style={styles.standing} accessibilityLabel={`Your level ${state.level.level}${state.bond?`, bond ${state.bond.level}`:''}${state.vip?', VIP':''}`}>
   <View style={styles.standRow}><Text style={styles.standText}>⭐ Your level {state.level.level}{state.vip?'  ·  👑 VIP':''}</Text><Text style={styles.standHint}>{state.level.nextLevel?`Lv ${state.level.nextLevel} in ${state.level.creditsToNext.toLocaleString()} XP`:'Top level'}</Text></View>
   <View style={styles.bar}><View style={[styles.barFill,{width:`${state.level.nextAt?Math.min(100,Math.round(100*state.level.qualifyingCredits/state.level.nextAt)):100}%`}]}/></View>
   {state.bond?<><View style={[styles.standRow,{marginTop:8}]}><Text style={styles.standText}>💗 Bond: {state.bond.name}</Text><Text style={styles.standHint}>{state.bond.nextLevel?`${state.bond.nextName} in ${(state.bond.nextAt-state.bond.points).toLocaleString()}`:'Highest bond'}</Text></View>
   <View style={styles.bar}><View style={[styles.barFill,styles.bondFill,{width:`${state.bond.nextAt?Math.min(100,Math.round(100*state.bond.points/state.bond.nextAt)):100}%`}]}/></View></>:null}
  </View>:null}
  {state.loading?<ActivityIndicator color={COLORS.primary} style={{marginVertical:60}}/>:!state.available||!state.gifts.length?<Text style={styles.empty}>Gifts are currently unavailable.</Text>:<View onLayout={e=>{const w=e.nativeEvent.layout.width;if(w>0)setPageWidth(w);}}>
   {pageWidth?<FlatList horizontal pagingEnabled showsHorizontalScrollIndicator={false} data={pages} keyExtractor={(_,n)=>`page-${n}`} onScroll={onScroll} scrollEventThrottle={32}
    getItemLayout={(_,n)=>({length:pageWidth,offset:pageWidth*n,index:n})}
    renderItem={({item:giftsOnPage})=><View style={[styles.page,{width:pageWidth}]}>{giftsOnPage.map((item,index)=>{const on=selectedId===item.giftId,tier=tierOf(item),lock=item.locked,hidePrice=lock&&lock.reason!=='vip_required';return <FadeIn key={item.giftId} index={index} style={styles.cell}>
     <Pressy disabled={Boolean(sending)} scaleTo={0.94} accessibilityRole="button" accessibilityState={{selected:on}} accessibilityLabel={`${item.name}, ${item.priceCredits} Credits${item.vipOnly?', VIP gift':''}${lock?`, locked until ${lockTag(lock)}`:''}`} style={[styles.gift,item.minBond?styles.bondGift:null,on&&{borderColor:TIER_STYLE[tier].frame}]} onPress={()=>on?send(item):setSelectedId(item.giftId)}>
      <View style={styles.badges} pointerEvents="none">
       {item.vipOnly?<View style={styles.vipBadge}><Text style={styles.vipText}>VIP</Text></View>:null}
       {item.minBond?<View style={styles.bondBadge}><Text style={styles.badgeText}>💗{item.minBond}</Text></View>:null}
      </View>
      <View style={[styles.art,hidePrice&&styles.dim]}><GiftArt gift={item} size={52}/></View>
      <Text numberOfLines={1} style={[styles.name,hidePrice&&styles.dimText]}>{item.name}</Text>
      {on?<View accessibilityRole="button" accessibilityLabel="Send gift" style={[styles.sendOuter,styles.send,lock&&styles.sendLocked]}>
       {sending===item.giftId?<ActivityIndicator size="small" color="#FFFFFF"/>:<Text style={styles.sendText}>{lock?'Unlock':'Send'}</Text>}
      </View>:hidePrice?<View style={styles.price}><Lock size={10} color={COLORS.primary}/><Text style={styles.lockText}>{lockTag(lock)}</Text></View>
      :<View style={styles.price}><Coins size={11} color={COLORS.secondary}/><Text style={[styles.priceText,{color:TIER_STYLE[tier].label}]}>{item.priceCredits.toLocaleString()}</Text></View>}
     </Pressy></FadeIn>;})}</View>}/>:null}
   {pages.length>1?<View style={styles.dots}>{pages.map((_,n)=><View key={n} style={[styles.dot,n===page&&styles.dotOn]}/>)}</View>:null}
  </View>}
  {selected?.locked?<Text style={styles.lockHint}>🔒 {lockLine(selected,selected.locked)}{selected.locked.reason==='vip_required'?' · or pick a bigger gift':''}</Text>:null}
  {state.preview?<Text style={styles.hint}>Preview prices. Sending switches on with the next server update.</Text>:null}
 </Sheet><GiftBurst gift={burst} onDone={()=>setBurst(null)}/></>;
};
const styles=StyleSheet.create({card:{maxHeight:'80%'},header:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:12},headRight:{flexDirection:'row',alignItems:'center',gap:8},title:{fontSize:19,fontWeight:'800',color:COLORS.text},tierText:{fontSize:11,fontWeight:'700',color:COLORS.textSecondary,marginTop:2,letterSpacing:0.6},
 bal:{flexDirection:'row',alignItems:'center',gap:6,backgroundColor:COLORS.surface,borderRadius:999,paddingLeft:12,paddingRight:4,height:34},balText:{color:COLORS.text,fontWeight:'800',fontSize:15,marginRight:6},plus:{width:26,height:26,borderRadius:13,backgroundColor:COLORS.primary,alignItems:'center',justifyContent:'center'},
 close:{width:32,height:32,borderRadius:16,backgroundColor:COLORS.surface,alignItems:'center',justifyContent:'center'},empty:{color:COLORS.textSecondary,textAlign:'center',marginVertical:50,fontSize:15},
 page:{flexDirection:'row',flexWrap:'wrap',rowGap:8},cell:{width:'25%',paddingHorizontal:4},
 gift:{alignItems:'center',paddingTop:10,height:128,borderRadius:16,backgroundColor:COLORS.surface,borderWidth:1.5,borderColor:'transparent',overflow:'hidden'},bondGift:{backgroundColor:COLORS.primarySoft},
 badges:{position:'absolute',top:5,left:5,flexDirection:'row',gap:3,zIndex:2},vipBadge:{backgroundColor:'#1A1208',borderColor:COLORS.secondary,borderWidth:1,borderRadius:7,paddingHorizontal:5,paddingVertical:1},vipText:{color:COLORS.secondary,fontSize:9,fontWeight:'900',fontStyle:'italic',letterSpacing:0.4},bondBadge:{backgroundColor:COLORS.primary,borderRadius:7,paddingHorizontal:4,paddingVertical:1},badgeText:{color:'#FFFFFF',fontSize:9,fontWeight:'800'},
 art:{marginTop:6},name:{fontSize:11,fontWeight:'700',color:COLORS.text,marginTop:2,paddingHorizontal:4},price:{flexDirection:'row',alignItems:'center',gap:3,marginTop:3},priceText:{fontSize:12,fontWeight:'800'},lockText:{fontSize:12,fontWeight:'800',color:COLORS.primary},
 sendOuter:{position:'absolute',left:0,right:0,bottom:0},send:{height:30,backgroundColor:COLORS.primary,alignItems:'center',justifyContent:'center'},sendLocked:{backgroundColor:COLORS.border},sendText:{color:'#FFFFFF',fontWeight:'800',fontSize:14},
 dots:{flexDirection:'row',justifyContent:'center',gap:6,marginTop:12},dot:{width:6,height:6,borderRadius:3,backgroundColor:COLORS.border},dotOn:{width:18,backgroundColor:COLORS.text},
 hint:{color:COLORS.textSecondary,fontSize:12,textAlign:'center',marginTop:10},lockHint:{color:COLORS.textSecondary,fontSize:13,fontWeight:'700',textAlign:'center',marginTop:10},
 standing:{backgroundColor:COLORS.surfaceAlt,borderRadius:14,paddingHorizontal:12,paddingVertical:8,marginBottom:12},standRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8},standText:{color:COLORS.text,fontWeight:'800',fontSize:13},standHint:{color:COLORS.textSecondary,fontWeight:'700',fontSize:12,flexShrink:1,textAlign:'right'},bar:{height:5,borderRadius:3,backgroundColor:COLORS.border,overflow:'hidden',marginTop:5},barFill:{height:'100%',backgroundColor:COLORS.secondary,borderRadius:3},bondFill:{backgroundColor:COLORS.primary},dim:{opacity:0.35},dimText:{opacity:0.55}});
export default GiftTray;
