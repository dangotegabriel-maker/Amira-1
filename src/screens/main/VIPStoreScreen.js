import {useSessionGuard} from '../../hooks/useSessionGuard';
import React,{useCallback,useState} from 'react';
import * as WebBrowser from 'expo-web-browser';
import {useActionLock} from '../../hooks/useActionLock';
import {paystackCheckoutEnabled} from '../../utils/paymentsConfig';
import {formatPrice} from '../../utils/formatPrice';
import {useFocusEffect} from '@react-navigation/native';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import { Button, EmptyState, FadeIn, Gradient, Option, Row, Screen, SectionLabel } from '../../components/ui';
import { Text } from '../../components/ThemedText';
import {Check,Crown} from 'lucide-react-native';
import {COLORS} from '../../theme/COLORS';
import {vipService} from '../../services/vipService';
const benefits=['Who Viewed Me identities','VIP Host Content access','Consumer photo sharing','Future paid messaging and video-call discounts','Better controlled rewards'];
const PLAN_NAMES={vip_3_day:'3 days',vip_7_day:'7 days',vip_30_day:'30 days'};
const unpaid=e=>/verif|not.*success|Provider did not/i.test(e?.message||'');
export default function VIPStoreScreen(){const current=useSessionGuard();const runAction=useActionLock(current);const [busy,setBusy]=useState('');const [pending,setPending]=useState(null);const [pick,setPick]=useState(null);const [state,setState]=useState(null),[plans,setPlans]=useState(null),[error,setError]=useState(false),[retry,setRetry]=useState(0);useFocusEffect(useCallback(()=>{let live=true;setError(false);setState(null);setPlans(null);Promise.all([vipService.state(),vipService.plans()]).then(([s,p])=>{if(live&&current()){setState(s);setPlans(p);}}).catch(()=>{if(live&&current()){setError(true);}});return()=>{live=false;};},[current,retry]));const confirm=reference=>runAction(`verify:${reference}`,async()=>{setBusy(reference);try{await vipService.verify(reference);if(!current())return;setPending(null);Alert.alert('VIP is active','Enjoy your VIP benefits.');setRetry(v=>v+1);}catch(e){if(current())Alert.alert(unpaid(e)?'Payment not finished':'Could not confirm payment',unpaid(e)?'We have not received this payment yet. If you paid, tap Check payment again in a moment.':e?.message||'Please try again.');}finally{if(current())setBusy('');}});
const buy=plan=>runAction(`buy:${plan.planId}`,async()=>{setBusy(plan.planId);try{const attempt=await vipService.initialize(plan.planId);if(!current())return;if(!attempt?.checkoutUrl)throw new Error('Payment checkout could not be started.');setPending(attempt.reference);await WebBrowser.openBrowserAsync(attempt.checkoutUrl);if(!current())return;setBusy('');await confirm(attempt.reference);}catch(e){if(current())Alert.alert('Payment not started',e?.message||'Please try again.');}finally{if(current())setBusy('');}});
if(error)return <View style={styles.center}><EmptyState icon={Crown} title="VIP information could not be loaded." action={<Button variant="ghost" title="Try again" onPress={()=>setRetry(value=>value+1)}/>}/></View>;
if(!state||!plans)return <View style={styles.center}><ActivityIndicator color={COLORS.primary}/></View>;
const canBuy=!state.active&&plans.available&&plans.plans.length&&paystackCheckoutEnabled();
const chosen=canBuy?(plans.plans.find(p=>p.planId===pick)||plans.plans.find(p=>p.planId==='vip_7_day')||plans.plans[0]):null;
const footer=chosen?<Button variant="gold" icon={Crown} accessibilityLabel={`Buy VIP ${PLAN_NAMES[chosen.planId]||chosen.planId} for ${formatPrice(chosen.amountMinor,chosen.currency)}`} title={`Get VIP ${PLAN_NAMES[chosen.planId]||chosen.planId} · ${formatPrice(chosen.amountMinor,chosen.currency)}`} loading={busy===chosen.planId} disabled={Boolean(busy)} onPress={()=>buy(chosen)}/>:null;
return <Screen footer={footer}>
 <FadeIn style={styles.hero}><Gradient colors={['#2E2414','#1A181D']} radius={16} style={StyleSheet.absoluteFill}/><Crown color={GOLD} size={40}/><Text style={styles.title}>Amira VIP</Text>
 {state.active?<><Text style={styles.active}>VIP is active</Text><Text style={styles.heroText}>Plan: {state.planId}</Text><Text style={styles.heroText}>Expires {new Date(state.expiresAtMs).toLocaleString()}</Text></>:<Text style={styles.heroText}>One membership with fixed 3-day, 7-day, or 30-day purchase options.</Text>}</FadeIn>
 {state.active?<Text style={styles.note}>Fixed duration. No automatic renewal. Renewing or extending while active is unavailable.</Text>:<>
 {benefits.map((item,i)=><FadeIn key={item} index={i+1}><Row icon={Check} title={item}/></FadeIn>)}
 {!plans.available||!plans.plans.length?<Text style={styles.unavailable}>VIP purchasing is currently unavailable.</Text>:!paystackCheckoutEnabled()?<Text style={styles.unavailable}>Checkout is not available yet.</Text>:<View style={{marginTop:14}}>
 <SectionLabel>Pick a plan</SectionLabel>
 {pending?<Button small variant="ghost" title={busy===pending?'Checking...':'Check payment'} accessibilityLabel="Check payment" disabled={Boolean(busy)} onPress={()=>confirm(pending)} style={{marginBottom:10}}/>:null}
 {plans.plans.map(plan=><Option key={plan.planId} gold icon={Crown} accessibilityLabel={`Choose VIP ${PLAN_NAMES[plan.planId]||plan.planId}`} title={`VIP ${PLAN_NAMES[plan.planId]||plan.planId}`} sub={plan.planId==='vip_7_day'?'Most popular':'One-time'} selected={chosen?.planId===plan.planId} onPress={()=>setPick(plan.planId)} right={<Text style={styles.price}>{formatPrice(plan.amountMinor,plan.currency)}</Text>}/>)}
 <Text style={styles.note}>Paid with mobile money or card through Paystack. No automatic renewal.</Text></View>}</>}
</Screen>;}
const GOLD='#FFB547';
const styles=StyleSheet.create({center:{flex:1,alignItems:'center',justifyContent:'center',backgroundColor:COLORS.background},hero:{alignItems:'center',padding:22,borderRadius:16,overflow:'hidden',borderWidth:1,borderColor:'#3A2E18',marginBottom:10},title:{fontSize:26,fontWeight:'800',color:GOLD,marginTop:8},heroText:{color:'#D8C9A5',textAlign:'center',marginTop:6,fontSize:13,lineHeight:19},active:{fontSize:17,fontWeight:'800',color:COLORS.text,marginTop:8},note:{color:COLORS.textSecondary,lineHeight:19,marginTop:12,fontSize:12.5},price:{color:GOLD,fontWeight:'800',fontSize:15},unavailable:{color:COLORS.textSecondary,fontWeight:'700',marginTop:18,textAlign:'center'}});
