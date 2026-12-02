import {useSessionGuard} from '../../hooks/useSessionGuard';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import { Coins, SlidersHorizontal, Video } from 'lucide-react-native';
import { useUser } from '../../context/UserContext';
import { isConsumer } from '../../models/userModel';
import { COLORS } from '../../theme/COLORS';
import { discoveryService } from '../../services/discoveryService';
import HostCard from '../../components/HostCard';
import DiscoveryFilterModal from '../../components/DiscoveryFilterModal';
import {useDiscoveryFilters,EMPTY_DISCOVERY_FILTERS} from '../../hooks/useDiscoveryFilters';
import {filterDiscoveryHosts,discoveryFilterCount} from '../../utils/discoveryFilters';
import { startVideoCall } from '../../services/callNavigationService';
import SponsoredCallInviteBanner from '../../components/SponsoredCallInviteBanner';

const TABS = ['For You', 'New', 'Following'];
const HomeScreen = ({ navigation }) => {
  const {user}=useUser(); const credits=Number(user?.wallet?.creditBalance)||0;
  const request=useRef(0);
  const [visibleIds,setVisibleIds]=useState(new Set());
  const viewability=useRef({itemVisiblePercentThreshold:50}).current;
  const onViewableItemsChanged=useRef(({viewableItems})=>setVisibleIds(new Set(viewableItems.map(entry=>entry.item.uid)))).current;
  const [activeTab,setActiveTab]=useState('For You'); const [hosts,setHosts]=useState([]); const [loading,setLoading]=useState(true); const [error,setError]=useState('');
  const [filters,setFilters]=useDiscoveryFilters(); const focused=useIsFocused(); const [filterOpen,setFilterOpen]=useState(false);
  const current=useSessionGuard('',focused);
  const loadHosts=useCallback(async()=>{const version=++request.current;setLoading(true);setError('');try{const result=activeTab==='Following'?await discoveryService.getFollowingHosts():activeTab==='New'?await discoveryService.getNewHosts():await discoveryService.getApprovedHosts();if(current()&&version===request.current)setHosts(result);}catch(e){if(current()&&version===request.current){setHosts([]);setError('Hosts could not be loaded. Try again.');}}finally{if(current()&&version===request.current)setLoading(false);}},[activeTab,current]);
  useFocusEffect(useCallback(()=>{loadHosts();return()=>{request.current++;};},[loadHosts]));
  const visibleHosts=useMemo(()=>filterDiscoveryHosts(hosts,filters),[hosts,filters]);
  const activeFilterCount=discoveryFilterCount(filters);
  const storyHosts=visibleHosts.filter((host)=>host.hasActiveStory&&host.stories?.length);
  const openProfile=(host)=>navigation.navigate('UserProfile',{userId:host.uid});
  const openStory=(host)=>navigation.navigate('StoryViewer',{stories:host.stories,userName:host.username});
  const empty=error||(activeTab==='Following'?'Follow approved hosts to browse them here.':activeTab==='New'?'No hosts were approved in the last 14 days.':'No Hosts match your filters right now.');
  const openChat=(host)=>navigation.navigate('ChatDetail',{userId:host.uid,name:host.username});
  return <View style={styles.container}>
    <View style={styles.header}>
      <View style={styles.topRow}>{isConsumer(user)?<TouchableOpacity accessibilityLabel={`${credits} Credits, recharge`} style={styles.credits} onPress={()=>navigation.navigate('RechargeHub')}><Coins color={COLORS.secondary} size={16}/><Text style={styles.creditsText}>{credits.toLocaleString()}</Text></TouchableOpacity>:<View style={styles.creditsSpacer}/>}<Text style={styles.brand}>amira</Text><TouchableOpacity accessibilityLabel={activeFilterCount?`Filters, ${activeFilterCount} applied`:'Filters'} style={[styles.filter,activeFilterCount>0&&styles.filterActive]} onPress={()=>setFilterOpen(true)}><SlidersHorizontal color={activeFilterCount?'white':COLORS.text} size={19}/>{activeFilterCount>0&&<View style={styles.count}><Text style={styles.countText}>{activeFilterCount}</Text></View>}</TouchableOpacity></View>
      <View style={styles.tabs} accessibilityRole="tablist">{TABS.map((tab)=><TouchableOpacity key={tab} accessibilityRole="tab" accessibilityState={{selected:activeTab===tab}} style={styles.tab} onPress={()=>setActiveTab(tab)}><Text style={[styles.tabText,activeTab===tab&&styles.activeTabText]}>{tab}</Text>{activeTab===tab&&<View style={styles.underline}/>}</TouchableOpacity>)}</View>
      {activeFilterCount>0&&<Text style={styles.filtered}>Filters applied · tap the filter button to edit or clear</Text>}
    </View>
    <SponsoredCallInviteBanner navigation={navigation}/>
    {loading?<View style={styles.center}><ActivityIndicator color={COLORS.primary} size="large"/></View>:<FlatList onViewableItemsChanged={onViewableItemsChanged} viewabilityConfig={viewability} data={visibleHosts} numColumns={2} columnWrapperStyle={styles.columns} keyExtractor={(item)=>item.uid} contentContainerStyle={styles.list} refreshing={loading} onRefresh={loadHosts}
      ListHeaderComponent={storyHosts.length?<View style={styles.storyBlock}><Text style={styles.storyTitle}>Stories</Text><ScrollView horizontal showsHorizontalScrollIndicator={false}>{storyHosts.map((host)=><TouchableOpacity key={host.uid} accessibilityLabel={`Watch ${host.username} story`} style={styles.story} onPress={()=>openStory(host)}><View style={styles.storyRing}><Image source={{uri:host.storyThumbnail||host.profilePic}} style={styles.storyImage}/></View><Text style={styles.storyName} numberOfLines={1}>{host.username}</Text></TouchableOpacity>)}</ScrollView></View>:null}
      renderItem={({item})=><HostCard host={item} autoCycle={focused&&visibleIds.has(item.uid)} onPress={()=>openProfile(item)} onCallPress={()=>startVideoCall({navigation,isCurrent:current,creator:item})} onMessagePress={()=>openChat(item)}/>}
      ListEmptyComponent={<View style={styles.empty}><SlidersHorizontal color={COLORS.primary} size={38}/><Text style={styles.emptyTitle}>Nothing to show</Text><Text style={styles.emptyText}>{empty}</Text>{error&&<TouchableOpacity onPress={loadHosts}><Text style={styles.clear}>Try Again</Text></TouchableOpacity>}{activeFilterCount>0&&<TouchableOpacity onPress={()=>setFilters(EMPTY_DISCOVERY_FILTERS)}><Text style={styles.clear}>Clear filters</Text></TouchableOpacity>}</View>}/>}
    <TouchableOpacity accessibilityLabel="Quick Match, meet someone now" style={styles.quick} onPress={()=>navigation.navigate('Match')} activeOpacity={0.9}><Text style={styles.quickText}>Quick Match: meet someone now</Text><View style={styles.quickButton}><Video color="white" size={16}/><Text style={styles.quickButtonText}>Start</Text></View></TouchableOpacity>
    <DiscoveryFilterModal visible={filterOpen} value={filters} onClose={()=>setFilterOpen(false)} onApply={setFilters} languages={[...new Set(hosts.flatMap(host=>host.languages||[]))].sort()}/></View>;
};
const styles=StyleSheet.create({container:{flex:1,backgroundColor:COLORS.background},header:{backgroundColor:COLORS.background,paddingTop:54,paddingHorizontal:16,paddingBottom:6},topRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},brand:{fontSize:24,fontWeight:'900',color:COLORS.primary,letterSpacing:-0.5},credits:{height:38,minWidth:84,paddingHorizontal:12,borderRadius:19,backgroundColor:COLORS.surface,flexDirection:'row',alignItems:'center',gap:6,shadowColor:'#000',shadowOpacity:.06,shadowRadius:4,shadowOffset:{width:0,height:1},elevation:1},creditsText:{color:COLORS.text,fontWeight:'800',fontSize:15},creditsSpacer:{width:84},tabs:{flexDirection:'row',gap:22,marginTop:12,alignItems:'flex-end'},tab:{paddingVertical:6,alignItems:'center'},tabText:{fontSize:16,fontWeight:'700',color:COLORS.textSecondary},activeTabText:{fontSize:20,fontWeight:'900',color:COLORS.text},underline:{height:3,borderRadius:2,backgroundColor:COLORS.primary,alignSelf:'stretch',marginTop:3},filter:{width:42,height:42,borderRadius:14,backgroundColor:COLORS.surface,alignItems:'center',justifyContent:'center'},filterActive:{backgroundColor:COLORS.primary},count:{position:'absolute',right:-3,top:-5,minWidth:16,height:16,borderRadius:8,backgroundColor:COLORS.plum,alignItems:'center',justifyContent:'center'},countText:{color:'white',fontSize:9,fontWeight:'900'},filtered:{color:COLORS.textSecondary,fontSize:12,marginTop:6},list:{paddingHorizontal:12,paddingTop:6,paddingBottom:96},columns:{justifyContent:'space-between'},center:{flex:1,alignItems:'center',justifyContent:'center'},storyBlock:{marginBottom:12},storyTitle:{fontSize:16,fontWeight:'800',marginHorizontal:4,marginBottom:8,color:COLORS.text},story:{width:72,alignItems:'center',marginRight:4},storyRing:{width:62,height:62,borderRadius:31,borderWidth:3,borderColor:COLORS.primary,padding:3},storyImage:{width:'100%',height:'100%',borderRadius:26},storyName:{fontSize:12,fontWeight:'700',color:COLORS.text,marginTop:4,maxWidth:68},empty:{alignItems:'center',paddingHorizontal:30,marginTop:80,width:'100%'},emptyTitle:{fontSize:21,fontWeight:'900',color:COLORS.text,marginTop:12},emptyText:{color:COLORS.textSecondary,textAlign:'center',marginTop:7,lineHeight:20},clear:{color:COLORS.primary,fontWeight:'900',marginTop:14},quick:{position:'absolute',left:16,right:16,bottom:14,height:54,borderRadius:27,backgroundColor:COLORS.plum,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingLeft:18,paddingRight:8,shadowColor:'#000',shadowOpacity:.2,shadowRadius:12,shadowOffset:{width:0,height:6},elevation:6},quickText:{color:'white',fontWeight:'700',fontSize:14,flexShrink:1},quickButton:{height:40,borderRadius:20,paddingHorizontal:16,backgroundColor:COLORS.primary,flexDirection:'row',alignItems:'center',gap:6},quickButtonText:{color:'white',fontWeight:'800',fontSize:14}});export default HomeScreen;
