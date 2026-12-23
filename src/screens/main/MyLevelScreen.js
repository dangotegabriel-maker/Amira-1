import { useActionLock } from '../../hooks/useActionLock';
import {useSessionGuard} from '../../hooks/useSessionGuard';
import React,{useEffect,useRef,useState} from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Button, FadeIn, Gradient, Pressy } from '../../components/ui';
import { Text } from '../../components/ThemedText';
import {useIsFocused} from '@react-navigation/native';
import {useUser} from '../../context/UserContext';
import {isConsumer} from '../../models/userModel';
import {levelService} from '../../services/levelService';
import {giftService} from '../../services/giftService';
import {AmiraLevelBadge} from '../../components/AmiraLevelBadge';
import {COLORS} from '../../theme/COLORS';
const {LEVELS}=require('../../../functions/src/levelDomain');
const {STARTER_GIFTS}=require('../../../shared/giftCatalog');
// Gifts that unlock exactly at this Level (bond Gifts are listed in chat).
const giftsAt=(gifts,level)=>gifts.filter(g=>(g.minLevel||0)===level&&!g.minBond&&!g.vipOnly);
const rewardCopy=(reward)=>[reward.freeMessages&&`${reward.freeMessages} Chat Passes`,reward.freeVideoSeconds&&`${reward.freeVideoSeconds}s Free Video Time`,reward.quickMatchCount&&`${reward.quickMatchCount} Quick Matches`].filter(Boolean).join(' + ');
const MyLevelScreen=({navigation})=>{
 const {user}=useUser(),consumer=isConsumer(user),focused=useIsFocused(),{width}=useWindowDimensions();
 const current=useSessionGuard('',focused);
 const runAction=useActionLock(current);
 const [state,setState]=useState(null),[error,setError]=useState(false),[retry,setRetry]=useState(0),[claiming,setClaiming]=useState(null),[gifts,setGifts]=useState(STARTER_GIFTS);
 useEffect(()=>{setClaiming(null);},[current]);
 const strip=useRef(null),pageWidth=Math.max(250,width-36);
 useEffect(()=>{if(!consumer||!focused)return undefined;let active=true;setState(null);setError(false);levelService.getOwn().then(value=>{if(active&&current())setState(value);}).catch(()=>{if(active&&current())setError(true);});return()=>{active=false;};},[consumer,user?.uid,focused,retry,current]);
 useEffect(()=>{if(!consumer||!focused)return undefined;let active=true;giftService.catalog().then(value=>{if(active&&current()&&value?.available&&value.gifts?.length)setGifts(value.gifts);}).catch(()=>{});return()=>{active=false;};},[consumer,focused,current]);
 useEffect(()=>{if(state)strip.current?.scrollTo({x:state.level*pageWidth,animated:false});},[state?.level,pageWidth]);
 if(!consumer)return null;
 const claim=(level)=>runAction('claim',async()=>{
  if(!current()||claiming!==null)return;setClaiming(level);
  try{
   const result=await levelService.claim(level);if(!current())return;
   if(result.level===level)setState(previous=>({...previous,milestones:previous.milestones.map(item=>item.level===level?{...item,claimed:true,eligible:false}:item)}));
   Alert.alert('Milestone claimed','Your reward has been added.');
   try{const next=await levelService.getOwn();if(current())setState(next);}
   catch(_){if(current())Alert.alert('Milestone claimed','Level details could not be refreshed. Reopen My Level to refresh.');}
  }catch(_){if(current())Alert.alert('Milestone not confirmed','Please try again.');}
  finally{if(current())setClaiming(null);}
 });

 return <ScrollView style={styles.container} contentContainerStyle={styles.content}>
  <FadeIn style={styles.hero}><Gradient colors={['#2B1720','#1A181D']} radius={16} style={StyleSheet.absoluteFill}/><Text style={styles.title}>My Level</Text>{state?<><AmiraLevelBadge level={state.level}/><Text style={styles.big}>Level {state.level}</Text>{state.nextLevel?<><View style={styles.bar}><View style={[styles.barFill,{width:`${state.nextAt?Math.min(100,Math.round(100*(state.qualifyingCredits||0)/state.nextAt)):0}%`}]}/></View><Text style={styles.heroText}>{`${(state.creditsToNext||0).toLocaleString()} XP to Level ${state.nextLevel}`}</Text></>:state.nextLevel===null?<Text style={styles.heroText}>You reached the top Level.</Text>:null}</>:null}<Text style={styles.heroText}>Your Amira Level grows with XP from your goals and with Credits you buy, 1 XP each.</Text></FadeIn>
  {error?<View style={styles.card}><Text style={styles.body}>Unable to load your Amira Level.</Text><Pressy onPress={()=>setRetry(value=>value+1)}><Text style={styles.link}>Try again</Text></Pressy></View>:!state?<ActivityIndicator accessibilityLabel="Loading Amira Level" color={COLORS.primary}/>:<>
   <Text style={styles.sec}>YOUR AMIRA LEVEL</Text>
   <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} ref={strip} onContentSizeChange={()=>strip.current?.scrollTo({x:state.level*pageWidth,animated:false})} accessibilityLabel="Amira Levels 0 to 10" contentOffset={{x:state.level*pageWidth,y:0}}>
    {LEVELS.map(level=><View key={level} style={[styles.card,{width:pageWidth},level===state.level&&styles.current]} testID={`level-page-${level}`}>
      <AmiraLevelBadge level={level} large/><Text style={styles.heading}>{level===state.level?'Your current Level':level>state.level?'Locked':'Unlocked'}</Text>
      <Text style={styles.body}>{level===state.level?'This is your current place in Amira.':'Explore the Levels ahead.'}</Text>
      {level===0?<><Text style={styles.heading}>Gifts open to everyone</Text><Text style={styles.body}>{`${giftsAt(gifts,0).length} Gifts, from ${giftsAt(gifts,0)[0]?.name||'Rose'} up to ${giftsAt(gifts,0).at(-1)?.name||'High Heels'}`}</Text></>:giftsAt(gifts,level).length?<><Text style={styles.heading}>Gifts unlocked</Text><Text style={styles.body}>{giftsAt(gifts,level).map(g=>`${g.asset?.key||''} ${g.name}`.trim()).join('   ')}</Text></>:null}
      <Text style={styles.heading}>Benefits</Text>
      {state.milestones.filter(item=>item.level===level).length?state.milestones.filter(item=>item.level===level).map(item=><View key={item.level}><Text style={styles.body}>{rewardCopy(item.reward)}</Text>{item.claimed?<Text style={styles.body}>Milestone claimed</Text>:item.eligible&&<Button title="Claim milestone" disabled={claiming!==null} loading={claiming===item.level} onPress={()=>claim(item.level)} style={{marginTop:10}}/>}</View>):<Text style={styles.body}>Level benefits and milestone rewards are being prepared.</Text>}
    </View>)}
   </ScrollView>
   {!state.thresholdsConfigured&&<Text style={styles.body}>Level progression details are being prepared. Your Credit balance does not determine your Amira Level.</Text>}
   <Text style={styles.body}>Spending Credits or taking a break does not lower your Level.</Text>
   <Button title="See today's goals" onPress={()=>navigation.navigate('MemberJourney')} style={{marginTop:14}}/>
   <Button variant="ghost" title="Recharge" onPress={()=>navigation.navigate('RechargeHub')} style={{marginTop:14}}/>
  </>}
 </ScrollView>;
};
const styles=StyleSheet.create({container:{flex:1,backgroundColor:COLORS.background},content:{paddingHorizontal:18,paddingTop:8,paddingBottom:40},hero:{alignItems:'center',padding:22,borderRadius:16,overflow:'hidden',borderWidth:1,borderColor:COLORS.border},title:{fontSize:13,fontWeight:'700',color:COLORS.textSecondary,marginBottom:8},big:{fontSize:36,fontWeight:'800',color:COLORS.text,marginTop:8},heroText:{color:COLORS.textSecondary,fontSize:13,textAlign:'center',marginTop:4},sec:{fontSize:11.5,fontWeight:'800',color:COLORS.textSecondary,letterSpacing:0.8,marginTop:22},heading:{fontSize:16,fontWeight:'800',color:COLORS.text,marginTop:12},body:{color:COLORS.textSecondary,lineHeight:20,marginTop:8,fontSize:13.5},card:{backgroundColor:COLORS.surface,borderRadius:16,padding:18,marginVertical:12,borderWidth:2,borderColor:'transparent',alignItems:'flex-start'},current:{borderColor:COLORS.primary},link:{color:COLORS.primary,fontWeight:'800',marginTop:8},bar:{alignSelf:'stretch',height:8,borderRadius:4,backgroundColor:COLORS.border,overflow:'hidden',marginTop:12},barFill:{height:'100%',backgroundColor:COLORS.secondary,borderRadius:4}});
export default MyLevelScreen;
