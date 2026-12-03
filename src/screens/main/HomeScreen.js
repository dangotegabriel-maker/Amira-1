import { useSessionGuard } from '../../hooks/useSessionGuard';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Dimensions, FlatList, Image, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from '../../components/ThemedText';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, ChevronsUp, Coins, Gift, Heart, MessageCircle, Plus, Search, SlidersHorizontal, Video } from 'lucide-react-native';
import { getCountryByCode } from '../../data/countries';
import { useUser } from '../../context/UserContext';
import { isConsumer } from '../../models/userModel';
import { COLORS } from '../../theme/COLORS';
import { discoveryService } from '../../services/discoveryService';
import { followService } from '../../services/followService';
import { creditWalletService } from '../../services/creditWalletService';
import { rewardsService } from '../../services/rewardsService';
import DiscoveryFilterModal from '../../components/DiscoveryFilterModal';
import GiftTray from '../../components/GiftTray';
import FeedRail, { RailAvatar, RailButton } from '../../components/FeedRail';
import FlashSalePopup from '../../components/FlashSalePopup';
import DailyCheckInPopup from '../../components/DailyCheckInPopup';
import SponsoredCallInviteBanner from '../../components/SponsoredCallInviteBanner';
import { useDiscoveryFilters, EMPTY_DISCOVERY_FILTERS } from '../../hooks/useDiscoveryFilters';
import { useRotatingHostPhoto } from '../../hooks/useRotatingHostPhoto';
import { filterDiscoveryHosts, discoveryFilterCount } from '../../utils/discoveryFilters';
import { getHostCardLabels, hostCardAction } from '../../components/HostCard';
import { startVideoCall } from '../../services/callNavigationService';
import { rewardDescription } from '../../utils/rewardText';

const TABS = ['For You', 'New', 'Following'];
// Pop-ups show at most once per app launch, so the feed is never interrupted twice.
const shownThisLaunch = { daily: false, flash: false };

const FeedPage = ({ host, height, active, navigation, onGift, onCall, onChat, first }) => {
  const country = getCountryByCode(host.countryCode);
  const { uri, onError } = useRotatingHostPhoto(host, active);
  const { availability, kind } = hostCardAction(host, { hasMessage: true });
  const rate = getHostCardLabels(host).rate;
  const [following, setFollowing] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => (active && followService.subscribeRelationship ? followService.subscribeRelationship(host.uid, (value) => setFollowing(Boolean(value?.following)), () => {}) : undefined), [active, host.uid]);
  const toggleFollow = async () => {
    if (busy) return; setBusy(true);
    try { setFollowing(following ? await followService.unfollow(host.uid) : await followService.follow(host.uid)); } catch (e) { /* the profile screen shows follow errors */ } finally { setBusy(false); }
  };
  const bio = host.bio || host.hostProfile?.bio || '';
  const rawInterests = Array.isArray(host.interests) && host.interests.length ? host.interests : host.hostProfile?.interests;
  const interests = Array.isArray(rawInterests) ? rawInterests.filter((x) => typeof x === 'string').slice(0, 3) : [];
  const status = availability === 'online' ? 'Online' : availability === 'busy' ? 'In a call' : 'Offline';
  return <View style={[styles.page, { height }]}>
    {uri ? <Image source={{ uri }} onError={onError} style={StyleSheet.absoluteFill} resizeMode="cover" /> : <View style={[StyleSheet.absoluteFill, styles.noPhoto]}><Text style={styles.letter}>{host.username?.[0] || '?'}</Text></View>}
    <View pointerEvents="none" style={styles.shadeTop} /><View pointerEvents="none" style={styles.shadeBottom} />
    <FeedRail style={{ bottom: 40 }}>
      <RailAvatar uri={host.profilePic} ring={Boolean(host.hasActiveStory && host.stories?.length)} accessibilityLabel={host.hasActiveStory ? `Watch ${host.username} story` : `Open ${host.username} profile`}
        onPress={() => host.hasActiveStory && host.stories?.length ? navigation.navigate('StoryViewer', { stories: host.stories, userName: host.username }) : navigation.navigate('UserProfile', { userId: host.uid })}
        badge={<TouchableOpacity accessibilityLabel={following ? `Unfollow ${host.username}` : `Follow ${host.username}`} onPress={toggleFollow} hitSlop={8}>{following ? <Check color="#FFFFFF" size={13} strokeWidth={3} /> : <Plus color="#FFFFFF" size={14} strokeWidth={3} />}</TouchableOpacity>} />
      <RailButton tone="plain" label={following ? 'Following' : 'Follow'} accessibilityLabel={following ? `Unfollow ${host.username}` : `Follow ${host.username}`} onPress={toggleFollow} icon={<Heart color="#FFFFFF" fill={following ? COLORS.primary : 'transparent'} size={28} />} />
      <RailButton tone="plain" label="Chat" accessibilityLabel={`Message ${host.username}`} onPress={onChat} icon={<MessageCircle color="#FFFFFF" size={27} />} />
      <RailButton tone="gift" label="Gift" accessibilityLabel={`Send ${host.username} a gift`} onPress={onGift} icon={<Gift color="#1A1200" size={26} />} />
      <RailButton tone="call" label={kind === 'call' ? rate : status} disabled={kind !== 'call'} accessibilityLabel={kind === 'call' ? `Video call ${host.username}, ${rate}` : `${host.username} is ${status.toLowerCase()}`} onPress={onCall} icon={<Video color="#FFFFFF" fill="#FFFFFF" size={28} />} />
    </FeedRail>
    <TouchableOpacity activeOpacity={0.9} style={styles.caption} onPress={() => navigation.navigate('UserProfile', { userId: host.uid })} accessibilityLabel={`Open ${host.username} profile`}>
      <Text style={styles.name} numberOfLines={1}>{host.username}{host.age ? `, ${host.age}` : ''} {country?.flag || ''}</Text>
      <View style={styles.statusRow}><View style={[styles.dot, { backgroundColor: availability === 'online' ? COLORS.online : availability === 'busy' ? '#F59E0B' : '#8A8290' }]} /><Text style={styles.meta}>{[status, country?.name].filter(Boolean).join(' · ')}</Text></View>
      {!!bio && <Text style={styles.bio} numberOfLines={2}>{bio}</Text>}
      {interests.length > 0 && <View style={styles.tags}>{interests.map((tag) => <Text key={tag} style={styles.tag}>{tag}</Text>)}</View>}
      {first && <View style={styles.hint}><ChevronsUp color="rgba(255,255,255,.75)" size={16} /><Text style={styles.hintText}>Swipe up for the next person</Text></View>}
    </TouchableOpacity>
  </View>;
};

const HomeScreen = ({ navigation }) => {
  const { user } = useUser(); const credits = Number(user?.wallet?.creditBalance) || 0; const consumer = isConsumer(user);
  const insets = useSafeAreaInsets();
  const request = useRef(0);
  const [activeTab, setActiveTab] = useState('For You'); const [hosts, setHosts] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const [filters, setFilters] = useDiscoveryFilters(); const focused = useIsFocused(); const [filterOpen, setFilterOpen] = useState(false);
  const [height, setHeight] = useState(Dimensions.get('window').height); const [index, setIndex] = useState(0); const [giftHost, setGiftHost] = useState(null);
  const [popup, setPopup] = useState(null); const [daily, setDaily] = useState(null); const [claiming, setClaiming] = useState(false); const [offer, setOffer] = useState(null);
  const current = useSessionGuard('', focused);
  const loadHosts = useCallback(async () => { const version = ++request.current; setLoading(true); setError(''); try { const result = activeTab === 'Following' ? await discoveryService.getFollowingHosts() : activeTab === 'New' ? await discoveryService.getNewHosts() : await discoveryService.getApprovedHosts(); if (current() && version === request.current) { setHosts(result); setIndex(0); } } catch (e) { if (current() && version === request.current) { setHosts([]); setError('Hosts could not be loaded. Try again.'); } } finally { if (current() && version === request.current) setLoading(false); } }, [activeTab, current]);
  useFocusEffect(useCallback(() => { loadHosts(); return () => { request.current++; }; }, [loadHosts]));
  // Daily sign-in first, then a running flash sale. Both come from the server.
  useEffect(() => {
    if (!consumer || !focused) return;
    let active = true;
    (async () => {
      if (!shownThisLaunch.daily) {
        try { const dash = await rewardsService.getDashboard(); const claimed = dash?.checkIn?.lastClaimDate === dash?.dateKey || dash?.alreadyClaimed || dash?.claimed;
          if (active && current() && dash && !claimed && Array.isArray(dash.schedule) && dash.schedule.length) { shownThisLaunch.daily = true; setDaily(dash); setPopup('daily'); return; } } catch (e) { /* rewards are optional here */ }
      }
      if (!shownThisLaunch.flash && creditWalletService.listPackages) {
        try { const value = await creditWalletService.listPackages(); if (active && current() && value?.flashSale?.endsAtMs > Date.now()) { shownThisLaunch.flash = true; setOffer({ sale: value.flashSale, packages: value.packages || [] }); setPopup('flash'); } } catch (e) { /* no sale shown */ }
      }
    })();
    return () => { active = false; };
  }, [consumer, focused, popup === null]); // eslint-disable-line react-hooks/exhaustive-deps
  const claimDaily = async () => {
    if (claiming) return; setClaiming(true);
    try { const result = await rewardsService.claimDailyCheckIn(); if (!current()) return; setDaily(null); setPopup(null); Alert.alert('Reward claimed', rewardDescription(result?.reward || {})); }
    catch (e) { Alert.alert('Unable to claim reward', e.message || 'Please try again.'); }
    finally { if (current()) setClaiming(false); }
  };
  const visibleHosts = useMemo(() => filterDiscoveryHosts(hosts, filters), [hosts, filters]);
  const activeFilterCount = discoveryFilterCount(filters);
  const viewability = useRef({ itemVisiblePercentThreshold: 60 }).current;
  const onViewable = useRef(({ viewableItems }) => { if (viewableItems[0]) setIndex(viewableItems[0].index || 0); }).current;
  const empty = error || (activeTab === 'Following' ? 'Follow Hosts to see them here.' : activeTab === 'New' ? 'No Hosts were approved in the last 14 days.' : 'No Hosts match your filters right now.');
  return <View style={styles.container} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
    {loading ? <View style={styles.center}><ActivityIndicator color={COLORS.primary} size="large" /></View>
      : visibleHosts.length ? <FlatList data={visibleHosts} keyExtractor={(item) => item.uid} pagingEnabled snapToInterval={height} decelerationRate="fast" showsVerticalScrollIndicator={false}
        getItemLayout={(_, i) => ({ length: height, offset: height * i, index: i })} onViewableItemsChanged={onViewable} viewabilityConfig={viewability} refreshing={false} onRefresh={loadHosts} windowSize={3}
        renderItem={({ item, index: i }) => <FeedPage host={item} height={height} first={i === 0} active={focused && i === index} navigation={navigation}
          onGift={() => setGiftHost(item)} onChat={() => navigation.navigate('ChatDetail', { userId: item.uid, name: item.username })} onCall={() => startVideoCall({ navigation, isCurrent: current, creator: item })} />} />
      : <View style={styles.center}><SlidersHorizontal color={COLORS.primary} size={38} /><Text style={styles.emptyTitle}>Nothing to show</Text><Text style={styles.emptyText}>{empty}</Text>
        {!!error && <TouchableOpacity onPress={loadHosts}><Text style={styles.clear}>Try again</Text></TouchableOpacity>}
        {activeFilterCount > 0 && <TouchableOpacity onPress={() => setFilters(EMPTY_DISCOVERY_FILTERS)}><Text style={styles.clear}>Clear filters</Text></TouchableOpacity>}</View>}
    <View style={[styles.top, { paddingTop: Math.max(insets.top, 12) + 4 }]} pointerEvents="box-none">
      <View style={styles.tabs} accessibilityRole="tablist">{TABS.map((tab) => <TouchableOpacity key={tab} accessibilityRole="tab" accessibilityState={{ selected: activeTab === tab }} onPress={() => setActiveTab(tab)} style={styles.tab}><Text style={[styles.tabText, activeTab === tab && styles.tabOn]}>{tab}</Text>{activeTab === tab && <View style={styles.underline} />}</TouchableOpacity>)}</View>
      <View style={styles.topRow} pointerEvents="box-none">
        {consumer ? <TouchableOpacity accessibilityLabel={`${credits} Credits, recharge`} style={styles.credits} onPress={() => navigation.navigate('RechargeHub')}><Coins color={COLORS.secondary} size={16} /><Text style={styles.creditsText}>{credits.toLocaleString()}</Text><View style={styles.plus}><Plus color="#FFFFFF" size={12} strokeWidth={3} /></View></TouchableOpacity> : <View />}
        <View style={styles.actions}>
          <TouchableOpacity accessibilityLabel="Find by Amira ID" style={styles.glass} onPress={() => navigation.navigate('FindById')}><Search color="#FFFFFF" size={19} /></TouchableOpacity>
          <TouchableOpacity accessibilityLabel={activeFilterCount ? `Filters, ${activeFilterCount} applied` : 'Filters'} style={[styles.glass, activeFilterCount > 0 && { backgroundColor: COLORS.primary }]} onPress={() => setFilterOpen(true)}><SlidersHorizontal color="#FFFFFF" size={19} /></TouchableOpacity>
        </View>
      </View>
      <SponsoredCallInviteBanner navigation={navigation} />
    </View>
    <GiftTray visible={Boolean(giftHost)} hostUid={giftHost?.uid} source="host_profile" onClose={() => setGiftHost(null)} />
    <DiscoveryFilterModal visible={filterOpen} value={filters} onClose={() => setFilterOpen(false)} onApply={setFilters} languages={[...new Set(hosts.flatMap((host) => host.languages || []))].sort()} />
    <DailyCheckInPopup visible={popup === 'daily'} dashboard={daily} claiming={claiming} onClaim={claimDaily} onClose={() => setPopup(null)} />
    <FlashSalePopup visible={popup === 'flash'} sale={offer?.sale} packages={offer?.packages} onClose={() => setPopup('done')} onTopUp={() => { setPopup('done'); navigation.navigate('RechargeHub'); }} />
  </View>;
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30 },
  page: { width: '100%', backgroundColor: '#000' },
  noPhoto: { alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.surfaceAlt }, letter: { color: COLORS.textSecondary, fontSize: 90, fontWeight: '900' },
  shadeTop: { position: 'absolute', top: 0, left: 0, right: 0, height: 170, backgroundColor: 'rgba(0,0,0,.28)' },
  shadeBottom: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 300, backgroundColor: 'rgba(0,0,0,.42)' },
  caption: { position: 'absolute', left: 16, right: 96, bottom: 22 },
  name: { color: '#FFFFFF', fontSize: 26, fontWeight: '900' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }, dot: { width: 8, height: 8, borderRadius: 4 },
  meta: { color: 'rgba(255,255,255,.9)', fontSize: 13, fontWeight: '600' },
  bio: { color: '#FFFFFF', fontSize: 14, lineHeight: 19, marginTop: 8 },
  tags: { flexDirection: 'row', gap: 6, marginTop: 10, flexWrap: 'wrap' }, tag: { color: '#FFFFFF', fontSize: 12, fontWeight: '700', backgroundColor: 'rgba(255,255,255,.18)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 12 }, hintText: { color: 'rgba(255,255,255,.75)', fontSize: 12 },
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 14 },
  tabs: { flexDirection: 'row', justifyContent: 'center', gap: 20 }, tab: { alignItems: 'center', paddingVertical: 4 },
  tabText: { color: 'rgba(255,255,255,.7)', fontSize: 16, fontWeight: '800' }, tabOn: { color: '#FFFFFF' },
  underline: { height: 3, width: 26, borderRadius: 2, backgroundColor: COLORS.surfaceAlt, marginTop: 4 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 },
  credits: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingLeft: 12, paddingRight: 5, borderRadius: 18, backgroundColor: 'rgba(0,0,0,.4)' },
  creditsText: { color: '#FFFFFF', fontWeight: '900', fontSize: 15 }, plus: { width: 26, height: 26, borderRadius: 13, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: 8 }, glass: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,.4)', alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { color: COLORS.text, fontSize: 21, fontWeight: '900', marginTop: 12 }, emptyText: { color: COLORS.textSecondary, textAlign: 'center', marginTop: 7, lineHeight: 20 }, clear: { color: COLORS.primary, fontWeight: '900', marginTop: 14 },
});
export default HomeScreen;
