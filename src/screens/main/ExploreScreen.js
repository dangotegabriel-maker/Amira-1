import {useSessionGuard} from '../../hooks/useSessionGuard';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Image, ScrollView, StyleSheet, View } from 'react-native';
import { Button, EmptyState, FadeIn, Gradient, Pill, Pressy, useInsets } from '../../components/ui';
import { Text } from '../../components/ThemedText';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import { Search, SlidersHorizontal, Sparkles } from 'lucide-react-native';
import { getCountryByCode } from '../../data/countries';
import { useUser } from '../../context/UserContext';
import { COLORS } from '../../theme/COLORS';
import { discoveryService } from '../../services/discoveryService';
import HostCard from '../../components/HostCard';
import DiscoveryFilterModal from '../../components/DiscoveryFilterModal';
import {useDiscoveryFilters,EMPTY_DISCOVERY_FILTERS} from '../../hooks/useDiscoveryFilters';
import {filterDiscoveryHosts,discoveryFilterCount} from '../../utils/discoveryFilters';
import { startVideoCall } from '../../services/callNavigationService';
import SponsoredCallInviteBanner from '../../components/SponsoredCallInviteBanner';

const ExploreScreen = ({ navigation }) => {
  useUser();
  const request=useRef(0);
  const [visibleIds,setVisibleIds]=useState(new Set());
  const viewability=useRef({itemVisiblePercentThreshold:50}).current;
  const onViewableItemsChanged=useRef(({viewableItems})=>setVisibleIds(new Set(viewableItems.map(entry=>entry.item.uid)))).current;
  const activeTab='For You'; const [hosts,setHosts]=useState([]); const [loading,setLoading]=useState(true); const [error,setError]=useState('');
  const [filters,setFilters]=useDiscoveryFilters(); const focused=useIsFocused(); const [filterOpen,setFilterOpen]=useState(false);
  const current=useSessionGuard('',focused);
  const loadHosts=useCallback(async()=>{const version=++request.current;setLoading(true);setError('');try{const result=activeTab==='Following'?await discoveryService.getFollowingHosts():activeTab==='New'?await discoveryService.getNewHosts():await discoveryService.getApprovedHosts();if(current()&&version===request.current)setHosts(result);}catch(e){if(current()&&version===request.current){setHosts([]);setError('Hosts could not be loaded. Try again.');}}finally{if(current()&&version===request.current)setLoading(false);}},[activeTab,current]);
  useFocusEffect(useCallback(()=>{loadHosts();return()=>{request.current++;};},[loadHosts]));
  const visibleHosts=useMemo(()=>filterDiscoveryHosts(hosts,filters),[hosts,filters]);
  const activeFilterCount=discoveryFilterCount(filters);
  // Quick region chips: the countries Hosts are in right now, busiest first.
  const regions=useMemo(()=>{const counts=new Map();hosts.forEach(host=>{if(host.countryCode)counts.set(host.countryCode,(counts.get(host.countryCode)||0)+1);});
    return [...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,8).map(([code])=>getCountryByCode(code)).filter(Boolean);},[hosts]);
  const pickRegion=(country)=>setFilters({...filters,country:country||null,region:''});
  const storyHosts=visibleHosts.filter((host)=>host.hasActiveStory&&host.stories?.length);
  const openProfile=(host)=>navigation.navigate('UserProfile',{userId:host.uid});
  const openStory=(host)=>navigation.navigate('StoryViewer',{stories:host.stories,userName:host.username,userId:host.uid,avatar:host.profilePic});
  const empty=error||(activeTab==='Following'?'Follow approved hosts to browse them here.':activeTab==='New'?'No hosts were approved in the last 14 days.':'No Hosts match your filters right now.');
  const openChat=(host)=>navigation.navigate('ChatDetail',{userId:host.uid,name:host.username});
  const insets=useInsets();
  const header=<View>
    <View style={styles.hd}><Text style={styles.title} accessibilityRole="header">Explore</Text>
      <Pressy accessibilityLabel={activeFilterCount?`Filters, ${activeFilterCount} applied`:'Filters'} style={[styles.ibx,activeFilterCount>0&&styles.ibxOn]} onPress={()=>setFilterOpen(true)}><SlidersHorizontal color={activeFilterCount?'#FFFFFF':COLORS.text} size={20}/>{activeFilterCount>0&&<View style={styles.count}><Text style={styles.countText}>{activeFilterCount}</Text></View>}</Pressy></View>
    <Pressy accessibilityLabel="Find by Amira ID" style={styles.search} onPress={()=>navigation.navigate('FindById')}><Search color={COLORS.textSecondary} size={18}/><Text style={styles.searchText}>Find someone by Amira ID</Text></Pressy>
    <Pressy accessibilityLabel="Quick Match, meet someone now" onPress={()=>navigation.navigate('Match')}><Gradient colors={[COLORS.primary,'#B0245A']} radius={16} style={styles.qm}>
      <Sparkles color="#FFFFFF" size={22}/><View style={{flex:1}}><Text style={styles.qmTitle}>Quick Match</Text><Text style={styles.qmSub}>Meet someone in seconds</Text></View><View style={styles.qmBtn}><Text style={styles.qmBtnText}>Start</Text></View>
    </Gradient></Pressy>
    {regions.length>1&&<ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.regions} contentContainerStyle={styles.regionRow}>{[null,...regions].map(country=>{const selected=country?filters.country?.cca2===country.cca2:!filters.country&&!filters.region;return <Pill key={country?.cca2||'all'} active={selected} accessibilityLabel={country?`Show Hosts in ${country.name}`:'Show Hosts in all regions'} onPress={()=>pickRegion(country)} label={country?`${country.flag} ${country.name}`:'🌍 All'}/>;})}</ScrollView>}
    {storyHosts.length?<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.stories}>{storyHosts.map((host)=><Pressy key={host.uid} accessibilityLabel={`Watch ${host.username} story`} style={styles.story} onPress={()=>openStory(host)}><View style={styles.storyRing}><Image source={{uri:host.storyThumbnail||host.profilePic}} style={styles.storyImage}/></View><Text style={styles.storyName} numberOfLines={1}>{host.username}</Text></Pressy>)}</ScrollView>:null}
    <SponsoredCallInviteBanner navigation={navigation}/>
  </View>;
  return <View style={[styles.container,{paddingTop:insets.top+8}]}>
    <FlatList onViewableItemsChanged={onViewableItemsChanged} viewabilityConfig={viewability} data={loading?[]:visibleHosts} numColumns={2} columnWrapperStyle={styles.columns} keyExtractor={(item)=>item.uid} contentContainerStyle={styles.list} refreshing={loading} onRefresh={loadHosts} showsVerticalScrollIndicator={false}
      ListHeaderComponent={header}
      renderItem={({item,index})=><FadeIn index={index} style={{width:'48.5%'}}><HostCard host={item} autoCycle={focused&&visibleIds.has(item.uid)} onPress={()=>openProfile(item)} onCallPress={()=>startVideoCall({navigation,isCurrent:current,creator:item})} onMessagePress={()=>openChat(item)} compact fill/></FadeIn>}
      ListEmptyComponent={loading?<View style={styles.center}><ActivityIndicator color={COLORS.primary} size="large"/></View>:<EmptyState icon={SlidersHorizontal} title="Nothing to show" sub={empty} action={<>{error?<Button variant="ghost" title="Try again" onPress={loadHosts}/>:null}{activeFilterCount>0?<Button variant="ghost" title="Clear filters" onPress={()=>setFilters(EMPTY_DISCOVERY_FILTERS)}/>:null}</>}/>}/>
    <DiscoveryFilterModal visible={filterOpen} value={filters} onClose={()=>setFilterOpen(false)} onApply={setFilters} languages={[...new Set(hosts.flatMap(host=>host.languages||[]))].sort()}/></View>;
};
const styles=StyleSheet.create({container:{flex:1,backgroundColor:COLORS.background},pad:{paddingHorizontal:18},hd:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginTop:2,marginBottom:12},title:{fontSize:24,fontWeight:'800',color:COLORS.text,letterSpacing:-0.5},ibx:{width:40,height:40,borderRadius:14,backgroundColor:COLORS.surface,borderWidth:1,borderColor:COLORS.border,alignItems:'center',justifyContent:'center'},ibxOn:{backgroundColor:COLORS.primary,borderColor:COLORS.primary},count:{position:'absolute',right:-4,top:-5,minWidth:16,height:16,borderRadius:8,backgroundColor:COLORS.secondary,alignItems:'center',justifyContent:'center'},countText:{color:'#1A1200',fontSize:9,fontWeight:'900'},
search:{height:46,borderRadius:14,backgroundColor:COLORS.surface,borderWidth:1,borderColor:COLORS.border,flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:16,marginBottom:10},searchText:{color:COLORS.textSecondary,fontSize:15},
qm:{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:12,paddingHorizontal:14,marginBottom:12},qmTitle:{color:'#FFFFFF',fontWeight:'800',fontSize:14.5},qmSub:{color:'#FFFFFF',fontSize:12,opacity:.9,marginTop:1},qmBtn:{backgroundColor:'#FFFFFF',borderRadius:14,paddingVertical:8,paddingHorizontal:14},qmBtnText:{color:COLORS.primary,fontWeight:'800'},
regions:{marginBottom:12,marginHorizontal:-18,flexGrow:0},regionRow:{paddingHorizontal:18,gap:7},stories:{gap:12,marginBottom:12},story:{width:62,alignItems:'center'},storyRing:{width:58,height:58,borderRadius:29,borderWidth:2,borderColor:COLORS.primary,padding:2},storyImage:{width:'100%',height:'100%',borderRadius:27},storyName:{fontSize:11.5,fontWeight:'600',color:COLORS.text,marginTop:4,maxWidth:62},
list:{paddingHorizontal:18,paddingBottom:30},columns:{justifyContent:'space-between',marginBottom:10},center:{alignItems:'center',justifyContent:'center',paddingVertical:60}});export default ExploreScreen;
