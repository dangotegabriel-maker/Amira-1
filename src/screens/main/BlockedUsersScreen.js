import { useActionLock } from '../../hooks/useActionLock';
import { useSessionGuard } from '../../hooks/useSessionGuard';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, FlatList } from 'react-native';
import { Ban } from 'lucide-react-native';
import { Button, EmptyState, FadeIn, Pill, Row } from '../../components/ui';
import { Text } from '../../components/ThemedText';
import {useFocusEffect} from '@react-navigation/native';
import {blockService} from '../../services/blockService';
import {publicIdentityService} from '../../services/publicIdentityService';
import {useUser} from '../../context/UserContext';
import {COLORS} from '../../theme/COLORS';
const BlockedUsersScreen=()=>{
 const {user}=useUser();
  const current = useSessionGuard(); const runAction=useActionLock(current); const [userRecord,setUserRecord]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[version,setVersion]=useState(0);
 const users=userRecord?.ownerUid===user?.uid ? userRecord.items : [];
 const setUsers=items=>setUserRecord(previous=>({ownerUid:user?.uid,items:typeof items==='function'?items(previous?.ownerUid===user?.uid?previous.items:[]):items}));
 useFocusEffect(useCallback(()=>{let active=true;setUsers([]);setLoading(true);setError('');
 publicIdentityService.blocked().then(items=>{if(active && current())setUsers(items);}).catch(()=>{if(active && current())setError('Blocked users could not be loaded.');}).finally(()=>{if(active && current())setLoading(false);});
 return ()=>{active=false;};},[user?.uid,version]));
 if(loading)return <ActivityIndicator style={{marginTop:80}} color={COLORS.primary}/>;
 return <FlatList style={styles.container} contentContainerStyle={styles.content} data={users} keyExtractor={item=>item.uid}
 ListEmptyComponent={<EmptyState icon={Ban} title={error||'No blocked users'} sub={error?undefined:'People you block will appear here. Showing up to 50 accounts.'} action={error?<Button variant="ghost" title="Retry" onPress={()=>setVersion(n=>n+1)}/>:null}/>}
 ListFooterComponent={users.length?<Text style={styles.note}>Blocked people can't see you, message you or call you.</Text>:null}
 renderItem={({item,index})=><FadeIn index={index}><Row image={item.profilePic||null} name={item.username} title={item.username||'Identity unavailable'} right={<Pill small label="Unblock" accessibilityLabel={`Unblock ${item.username||'user'}`} onPress={()=>runAction(item.uid,async()=>{if(!current())return;try{await blockService.unblock(item.uid);if(!current())return;setUsers(current=>current.filter(person=>person.uid!==item.uid));}catch(_){if(current())Alert.alert('Unable to unblock','Please retry.');}})}/>}/></FadeIn>}/>;
};
const styles=StyleSheet.create({container:{flex:1,backgroundColor:COLORS.background},content:{paddingHorizontal:18,paddingTop:8,paddingBottom:30,flexGrow:1},note:{color:COLORS.textSecondary,fontSize:12.5,marginTop:12}});export default BlockedUsersScreen;
