import React,{useCallback,useEffect,useState} from 'react';
import { Alert, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from './ThemedText';
import {Copy} from 'lucide-react-native';
import {COLORS} from '../theme/COLORS';
import {useIsFocused} from '@react-navigation/native';
import * as Clipboard from 'expo-clipboard';
import {amiraIdentityService} from '../services/amiraIdentityService';
const {validAmiraId}=require('../../functions/src/amiraIdDomain');
export const AmiraIdentity=({own=false,uid,amiraId,tone='dark',align='start'})=>{
 const focused=useIsFocused(),[id,setId]=useState(null),[loading,setLoading]=useState(own),[retry,setRetry]=useState(0);
 useEffect(()=>{if(!own||!focused||!uid)return undefined;let active=true;setId(null);setLoading(true);amiraIdentityService.ensure().then(result=>{if(active)setId({uid,amiraId:validAmiraId(result.amiraId)?result.amiraId:null});}).catch(error=>{console.warn('Account identity unavailable.',error.code||'unknown');if(active)setId(null);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[own,uid,focused,retry]);
 const visible=own?(id?.uid===uid?id.amiraId:null):validAmiraId(amiraId)?amiraId:null;
 const copy=useCallback(async()=>{if(!validAmiraId(visible))return;try{const copied=await Clipboard.setStringAsync(visible);if(copied===false)throw new Error('Copy unavailable.');Alert.alert('Copied','Amira ID copied.');}catch(error){Alert.alert('Copy failed','Please try again.');}},[visible]);
 if(!own&&!visible)return null;
 const light=tone==='light';
 return <View style={[styles.row,align==='center'&&{justifyContent:'center'}]}><Text style={[styles.label,light&&styles.light]}>ID</Text><Text style={[styles.value,light&&styles.light]}>{loading&&own?'Loading...':visible||'Unavailable'}</Text>{visible?<TouchableOpacity accessibilityLabel="Copy Amira ID" onPress={copy} hitSlop={10} style={styles.copy}><Copy size={13} color={light?'white':COLORS.textSecondary}/></TouchableOpacity>:own&&!loading?<TouchableOpacity onPress={()=>setRetry(value=>value+1)} hitSlop={8}><Text style={styles.retry}>Retry identity</Text></TouchableOpacity>:null}</View>;
};

const styles=StyleSheet.create({row:{flexDirection:'row',alignItems:'center',gap:4,marginTop:4},label:{color:COLORS.textSecondary,fontSize:12,fontWeight:'700'},value:{color:COLORS.textSecondary,fontSize:12,fontWeight:'600'},light:{color:'rgba(255,255,255,.9)'},copy:{padding:2},retry:{color:COLORS.primary,fontSize:12,fontWeight:'700',marginLeft:6}});
