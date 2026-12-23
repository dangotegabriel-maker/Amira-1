import { useSessionGuard } from '../../hooks/useSessionGuard';
import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ActivityIndicator, Alert, Dimensions, FlatList, Image, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from '../../components/ThemedText';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, ChevronsUp, Coins, Gift, Globe, Heart, MessageCircle, Plus, SlidersHorizontal, Video, X } from 'lucide-react-native';
import { FadeIn, Gradient, Pressy } from '../../components/ui';
import { getCountryByCode } from '../../data/countries';
import { getRegionByKey, regionForCountryCode } from '../../data/regions';
import CountrySheet from '../../components/CountrySheet';
import StoriesStrip, { StoriesPill } from '../../components/StoriesStrip';
import { allStoriesSeen, loadSeenStories, seenStoriesVersion, subscribeSeenStories } from '../../services/storySeenStore';
import { useUser } from '../../context/UserContext';
import { isConsumer } from '../../models/userModel';
import { COLORS } from '../../theme/COLORS';
import { discoveryService } from '../../services/discoveryService';
import { followService } from '../../services/followService';
import { creditWalletService } from '../../services/creditWalletService';
import { rewardsService } from '../../services/rewardsService';
import { memberJourneyService } from '../../services/memberJourneyService';
import DiscoveryFilterModal from '../../components/DiscoveryFilterModal';
import GiftTray from '../../components/GiftTray';
import FeedRail, { RailAvatar, RailButton } from '../../components/FeedRail';
import FlashSalePopup from '../../components/FlashSalePopup';
import { JourneyPill } from '../../components/MemberGoalsCard';
import DailyCheckInPopup from '../../components/DailyCheckInPopup';
import SponsoredCallInviteBanner from '../../components/SponsoredCallInviteBanner';
import { useDiscoveryFilters, EMPTY_DISCOVERY_FILTERS } from '../../hooks/useDiscoveryFilters';
import { useRotatingHostPhoto } from '../../hooks/useRotatingHostPhoto';
import { filterDiscoveryHosts, discoveryFilterCount } from '../../utils/discoveryFilters';
import { getHostCardLabels, hostCardAction } from '../../components/HostCard';
import { startVideoCall } from '../../services/callNavigationService';
import { rewardDescription } from '../../utils/rewardText';

const TABS = ['For You', 'New', 'Following'];
const TAB_LABELS = { 'For You': 'For you', New: 'New', Following: 'Following' };
// Pop-ups show at most once per app launch, so the feed is never interrupted twice.
const shownThisLaunch = { daily: false, flash: false };

const FeedPage = ({ host, height, active, navigation, onGift, onCall, onChat, onStory, storySeen, first }) => {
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
    <View pointerEvents="none" style={StyleSheet.absoluteFill}><Gradient angle="v" colors={['rgba(0,0,0,0.35)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.78)']} style={StyleSheet.absoluteFill} /></View>
    <FeedRail style={{ bottom: 118 }}>
      <RailAvatar uri={host.profilePic} ring={Boolean(host.hasActiveStory && host.stories?.length)} seen={storySeen} accessibilityLabel={host.hasActiveStory ? `Watch ${host.username} story` : `Open ${host.username} profile`}
        onPress={() => host.hasActiveStory && host.stories?.length ? onStory() : navigation.navigate('UserProfile', { userId: host.uid })}
        badge={<TouchableOpacity accessibilityLabel={following ? `Unfollow ${host.username}` : `Follow ${host.username}`} onPress={toggleFollow} hitSlop={8}>{following ? <Check color="#FFFFFF" size={13} strokeWidth={3} /> : <Plus color="#FFFFFF" size={14} strokeWidth={3} />}</TouchableOpacity>} />
      <RailButton tone="plain" label={following ? 'Following' : 'Follow'} accessibilityLabel={following ? `Unfollow ${host.username}` : `Follow ${host.username}`} onPress={toggleFollow} icon={<Heart color={following ? COLORS.primary : '#FFFFFF'} fill={following ? COLORS.primary : '#FFFFFF'} size={30} />} />
      <RailButton tone="plain" label="Chat" accessibilityLabel={`Message ${host.username}`} onPress={onChat} icon={<MessageCircle color="#FFFFFF" fill="#FFFFFF" size={29} />} />
      <RailButton tone="gift" label="Gift" accessibilityLabel={`Send ${host.username} a gift`} onPress={onGift} icon={<Gift color="#FFFFFF" size={29} />} />
      <RailButton tone="call" label={kind === 'call' ? rate : status} disabled={kind !== 'call'} accessibilityLabel={kind === 'call' ? `Video call ${host.username}, ${rate}` : `${host.username} is ${status.toLowerCase()}`} onPress={onCall} icon={<Video color="#FFFFFF" fill="#FFFFFF" size={30} />} />
    </FeedRail>
    <TouchableOpacity activeOpacity={0.9} style={styles.caption} onPress={() => navigation.navigate('UserProfile', { userId: host.uid })} accessibilityLabel={`Open ${host.username} profile`}>
      <FadeIn key={active ? 'on' : 'off'} from={16}>
      <View style={styles.nameRow}><Text style={styles.name} numberOfLines={1}>{host.username}{host.age ? `, ${host.age}` : ''}</Text><View style={styles.verified} accessibilityLabel="Verified Host"><Check color="#FFFFFF" size={11} strokeWidth={3.5} /></View></View>
      <View style={styles.statusRow}><View style={[styles.dot, { backgroundColor: availability === 'online' ? COLORS.online : availability === 'busy' ? '#F59E0B' : '#8A8290' }]} /><Text style={styles.meta}>{[status, country ? `${country.name} ${country.flag || ''}` : null].filter(Boolean).join(' · ')}</Text></View>
      {!!bio && <Text style={styles.bio} numberOfLines={2}>{bio}</Text>}
      {interests.length > 0 && <View style={styles.tags}>{interests.map((tag) => <Text key={tag} style={styles.tag}>{tag}</Text>)}</View>}
      </FadeIn>
    </TouchableOpacity>
    {first && <View pointerEvents="none" style={styles.hint}><ChevronsUp color="rgba(255,255,255,.75)" size={14} /><Text style={styles.hintText}>Swipe up for next</Text></View>}
  </View>;
};

const HomeScreen = ({ navigation }) => {
  const { user } = useUser(); const credits = Number(user?.wallet?.creditBalance) || 0; const consumer = isConsumer(user);
  const insets = useSafeAreaInsets();
  const request = useRef(0);
  const [activeTab, setActiveTab] = useState('For You'); const [hosts, setHosts] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const [filters, setFilters] = useDiscoveryFilters(); const focused = useIsFocused(); const [filterOpen, setFilterOpen] = useState(false);
  const [height, setHeight] = useState(Dimensions.get('window').height); const [index, setIndex] = useState(0); const [giftHost, setGiftHost] = useState(null);
  const [countryOpen, setCountryOpen] = useState(false); const [stripOpen, setStripOpen] = useState(false); const [fallbackSeen, setFallbackSeen] = useState('');
  const seenVersion = useSyncExternalStore(subscribeSeenStories, seenStoriesVersion, seenStoriesVersion);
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
  // The streak pill. It refreshes after a pop-up closes, since check-in moves the streak.
  const [journey, setJourney] = useState(null);
  useEffect(() => {
    if (!consumer || !focused || popup) return undefined;
    let active = true;
    Promise.resolve(memberJourneyService.get()).then((value) => { if (active && current()) setJourney(value); }).catch(() => { /* the pill is optional here */ });
    return () => { active = false; };
  }, [consumer, focused, popup, current]);
  const claimDaily = async () => {
    if (claiming) return; setClaiming(true);
    try { const result = await rewardsService.claimDailyCheckIn(); if (!current()) return; setDaily(null); setPopup(null); Alert.alert('Reward claimed', rewardDescription(result?.reward || {})); }
    catch (e) { Alert.alert('Unable to claim reward', e.message || 'Please try again.'); }
    finally { if (current()) setClaiming(false); }
  };
  const filteredHosts = useMemo(() => filterDiscoveryHosts(hosts, filters), [hosts, filters]);
  // Never an empty feed: a country with nobody in it widens to its region.
  const fallbackRegion = !loading && !filteredHosts.length && filters.country?.cca2 ? regionForCountryCode(filters.country.cca2) : null;
  const regionHosts = useMemo(() => (fallbackRegion ? filterDiscoveryHosts(hosts, { ...filters, country: null, region: fallbackRegion.key }) : []), [hosts, filters, fallbackRegion]);
  const widened = Boolean(fallbackRegion && regionHosts.length);
  const visibleHosts = widened ? regionHosts : filteredHosts;
  const activeFilterCount = discoveryFilterCount(filters);
  const place = filters.country || filters.region ? 1 : 0;
  const otherFilterCount = activeFilterCount - place;
  const placeRegion = !filters.country && filters.region ? getRegionByKey(filters.region) : null;
  const placeOnline = visibleHosts.filter((host) => host.hostStatus?.availability === 'online').length;
  const placeLabel = widened ? `${fallbackRegion.emoji} ${fallbackRegion.name}` : filters.country ? `${filters.country.flag || ''} ${filters.country.name}${placeOnline ? ` · ${placeOnline} online` : ''}` : placeRegion ? `${placeRegion.emoji} ${placeRegion.name}${placeOnline ? ` · ${placeOnline} online` : ''}` : '';
  const setPlace = useCallback(({ country, region }) => setFilters({ ...filters, country: country || null, region: country ? '' : region || '' }), [filters, setFilters]);
  // The country or region you picked is remembered on this phone.
  const placeKey = user?.uid ? `amira.placeFilter.v1.${user.uid}` : '';
  const restored = useRef('');
  useEffect(() => { loadSeenStories(); }, []);
  useEffect(() => {
    if (!placeKey || restored.current === placeKey) return;
    restored.current = placeKey;
    AsyncStorage.getItem(placeKey).then((raw) => { const saved = JSON.parse(raw || 'null'); if (!saved || !current() || filters.country || filters.region) return; const country = saved.cca2 ? getCountryByCode(saved.cca2) : null; if (country || getRegionByKey(saved.region)) setFilters({ ...filters, country, region: country ? '' : saved.region }); }).catch(() => {});
  }, [placeKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (placeKey && restored.current === placeKey) AsyncStorage.setItem(placeKey, JSON.stringify({ cca2: filters.country?.cca2 || '', region: filters.region || '' })).catch(() => {}); }, [placeKey, filters.country, filters.region]);
  // Stories: Hosts in this feed with a live story, unwatched first, then online, then newest.
  const storySeen = useCallback((host) => allStoriesSeen(host.stories), [seenVersion]); // eslint-disable-line react-hooks/exhaustive-deps
  const storyHosts = useMemo(() => {
    const newest = (host) => Math.max(0, ...(host.stories || []).map((story) => Number(story?.createdAtMs) || 0));
    return visibleHosts.filter((host) => host.hasActiveStory && host.stories?.length)
      .sort((a, b) => Number(storySeen(a)) - Number(storySeen(b)) || Number(b.hostStatus?.availability === 'online') - Number(a.hostStatus?.availability === 'online') || newest(b) - newest(a));
  }, [visibleHosts, storySeen]);
  const openStories = (startIndex) => navigation.navigate('StoryViewer', { queue: storyHosts, startIndex });
  const openHostStory = (host) => { const at = storyHosts.findIndex((item) => item.uid === host.uid); if (at >= 0) openStories(at); else navigation.navigate('StoryViewer', { queue: [host], startIndex: 0 }); };
  useEffect(() => { setStripOpen(false); }, [index]);
  const placeHosts = useMemo(() => filterDiscoveryHosts(hosts, { ...filters, country: null, region: '' }), [hosts, filters]);
  const showStrip = storyHosts.length > 0 && (index === 0 || stripOpen);
  const viewability = useRef({ itemVisiblePercentThreshold: 60 }).current;
  const onViewable = useRef(({ viewableItems }) => { if (viewableItems[0]) setIndex(viewableItems[0].index || 0); }).current;
  const empty = error || (activeTab === 'Following' ? 'Follow Hosts to see them here.' : activeTab === 'New' ? 'No Hosts were approved in the last 14 days.' : 'No Hosts match your filters right now.');
  return <View style={styles.container} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
    {loading ? <View style={styles.center}><ActivityIndicator color={COLORS.primary} size="large" /></View>
      : visibleHosts.length ? <FlatList data={visibleHosts} keyExtractor={(item) => item.uid} pagingEnabled snapToInterval={height} decelerationRate="fast" showsVerticalScrollIndicator={false}
        getItemLayout={(_, i) => ({ length: height, offset: height * i, index: i })} onViewableItemsChanged={onViewable} viewabilityConfig={viewability} refreshing={false} onRefresh={loadHosts} windowSize={3}
        renderItem={({ item, index: i }) => <FeedPage host={item} height={height} first={i === 0} active={focused && i === index} navigation={navigation} storySeen={storySeen(item)} onStory={() => openHostStory(item)}
          onGift={() => setGiftHost(item)} onChat={() => navigation.navigate('ChatDetail', { userId: item.uid, name: item.username })} onCall={() => startVideoCall({ navigation, isCurrent: current, creator: item })} />} />
      : <View style={styles.center}><SlidersHorizontal color={COLORS.primary} size={38} /><Text style={styles.emptyTitle}>Nothing to show</Text><Text style={styles.emptyText}>{empty}</Text>
        {!!error && <TouchableOpacity onPress={loadHosts}><Text style={styles.clear}>Try again</Text></TouchableOpacity>}
        {activeFilterCount > 0 && <TouchableOpacity onPress={() => setFilters(EMPTY_DISCOVERY_FILTERS)}><Text style={styles.clear}>Clear filters</Text></TouchableOpacity>}</View>}
    <View style={[styles.top, { paddingTop: Math.max(insets.top, 12) + 4 }]} pointerEvents="box-none">
      <View style={styles.tabs} accessibilityRole="tablist">{TABS.map((tab) => <TouchableOpacity key={tab} accessibilityRole="tab" accessibilityLabel={tab} accessibilityState={{ selected: activeTab === tab }} onPress={() => setActiveTab(tab)} style={styles.tab}><Text style={[styles.tabText, activeTab === tab && styles.tabOn]}>{TAB_LABELS[tab]}</Text>{activeTab === tab && <FadeIn from={0} duration={200}><View style={styles.underline} /></FadeIn>}</TouchableOpacity>)}</View>
      <View style={styles.topRow} pointerEvents="box-none">
        {consumer ? <TouchableOpacity accessibilityLabel={`${credits} Credits, recharge`} style={styles.credits} onPress={() => navigation.navigate('RechargeHub')}><Coins color={COLORS.secondary} size={16} /><Text style={styles.creditsText}>{credits.toLocaleString()}</Text><View style={styles.plus}><Plus color="#FFFFFF" size={12} strokeWidth={3} /></View></TouchableOpacity> : <View />}
        <View style={styles.topRight}>
          {consumer ? <JourneyPill journey={journey} onPress={() => navigation.navigate('MemberJourney')} /> : null}
          {otherFilterCount > 0 ? <TouchableOpacity accessibilityLabel={`Filters, ${otherFilterCount} applied`} style={styles.filterOn} onPress={() => setFilterOpen(true)}><SlidersHorizontal color="#FFFFFF" size={15} /><Text style={styles.filterOnText}>{otherFilterCount}</Text></TouchableOpacity> : null}
          <Pressy scaleTo={0.9} accessibilityRole="button" accessibilityLabel={place ? `Country filter, ${placeLabel.trim()}` : 'Filter by country'} onPress={() => setCountryOpen(true)} style={[styles.globe, place && styles.globeOn]}><Globe color="#FFFFFF" size={19} /></Pressy>
        </View>
      </View>
      {place ? <FadeIn from={-6} duration={220} style={styles.placeRow}><View style={styles.placePill}><Text style={styles.placeText} numberOfLines={1}>{placeLabel.trim()}</Text><TouchableOpacity accessibilityLabel="Remove country filter" hitSlop={10} onPress={() => setPlace({ country: null, region: '' })} style={styles.placeX}><X color="#FFFFFF" size={12} strokeWidth={3} /></TouchableOpacity></View></FadeIn> : null}
      {widened && fallbackSeen !== filters.country.cca2 ? <FadeIn from={-10} style={styles.toast}><Text style={{ fontSize: 22 }}>{filters.country.flag}</Text><View style={{ flex: 1 }}><Text style={styles.toastTitle}>No one in {filters.country.name} is here right now</Text><Text style={styles.toastText}>We're showing {fallbackRegion.name} instead.</Text></View><TouchableOpacity accessibilityLabel="Dismiss" hitSlop={8} onPress={() => setFallbackSeen(filters.country.cca2)}><X color={COLORS.textSecondary} size={16} /></TouchableOpacity></FadeIn> : null}
      {showStrip ? <StoriesStrip hosts={storyHosts} isSeen={storySeen} onOpen={openStories} /> : storyHosts.length ? <StoriesPill hosts={storyHosts} onPress={() => setStripOpen(true)} /> : null}
      <SponsoredCallInviteBanner navigation={navigation} />
    </View>
    <GiftTray visible={Boolean(giftHost)} hostUid={giftHost?.uid} source="host_profile" onClose={() => setGiftHost(null)} />
    <DiscoveryFilterModal visible={filterOpen} value={filters} onClose={() => setFilterOpen(false)} onApply={setFilters} languages={[...new Set(hosts.flatMap((host) => host.languages || []))].sort()} />
    <CountrySheet visible={countryOpen} onClose={() => setCountryOpen(false)} hosts={placeHosts} value={filters} onApply={setPlace} />
    <DailyCheckInPopup visible={popup === 'daily'} dashboard={daily} claiming={claiming} onClaim={claimDaily} onClose={() => setPopup(null)} />
    <FlashSalePopup visible={popup === 'flash'} sale={offer?.sale} packages={offer?.packages} onClose={() => setPopup('done')} onTopUp={() => { setPopup('done'); navigation.navigate('RechargeHub'); }} />
  </View>;
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30 },
  page: { width: '100%', backgroundColor: '#000' },
  noPhoto: { alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.surfaceAlt }, letter: { color: COLORS.textSecondary, fontSize: 90, fontWeight: '900' },
  caption: { position: 'absolute', left: 16, right: 96, bottom: 46 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { color: '#FFFFFF', fontSize: 26, fontWeight: '800', flexShrink: 1, letterSpacing: -0.3 },
  verified: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#3B82F6', alignItems: 'center', justifyContent: 'center' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }, dot: { width: 8, height: 8, borderRadius: 4 },
  meta: { color: 'rgba(255,255,255,.85)', fontSize: 13, fontWeight: '500' },
  bio: { color: '#FFFFFF', fontSize: 14, lineHeight: 20, marginTop: 6 },
  tags: { flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' }, tag: { color: '#FFFFFF', fontSize: 12, fontWeight: '700', backgroundColor: 'rgba(255,255,255,.18)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, overflow: 'hidden' },
  hint: { position: 'absolute', left: 0, right: 0, bottom: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 }, hintText: { color: 'rgba(255,255,255,.7)', fontSize: 12, fontWeight: '600' },
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 16 },
  tabs: { flexDirection: 'row', justifyContent: 'center', gap: 22 }, tab: { alignItems: 'center', paddingVertical: 4 },
  tabText: { color: 'rgba(255,255,255,.7)', fontSize: 16, fontWeight: '700' }, tabOn: { color: '#FFFFFF' },
  underline: { height: 2, width: 28, borderRadius: 1, backgroundColor: '#FFFFFF', marginTop: 4 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  credits: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 38, paddingLeft: 12, paddingRight: 6, borderRadius: 14, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  creditsText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 }, plus: { width: 26, height: 26, borderRadius: 13, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  globe: { width: 38, height: 38, borderRadius: 14, backgroundColor: 'rgba(26,24,29,0.85)', borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center' },
  globeOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  placeRow: { flexDirection: 'row', marginTop: 10 },
  placePill: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 32, paddingLeft: 11, paddingRight: 6, borderRadius: 16, backgroundColor: 'rgba(43,23,32,0.92)', borderWidth: 1, borderColor: COLORS.primary, maxWidth: '100%' },
  placeText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800', flexShrink: 1 },
  placeX: { width: 20, height: 20, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  toast: { marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 16, backgroundColor: 'rgba(20,18,22,0.94)', borderWidth: 1, borderColor: COLORS.border },
  toastTitle: { color: COLORS.text, fontSize: 13, fontWeight: '800' }, toastText: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },
  filterOn: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: COLORS.primary }, filterOnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  emptyTitle: { color: COLORS.text, fontSize: 21, fontWeight: '800', marginTop: 12 }, emptyText: { color: COLORS.textSecondary, textAlign: 'center', marginTop: 7, lineHeight: 20 }, clear: { color: COLORS.primary, fontWeight: '800', marginTop: 14 },
});
export default HomeScreen;
