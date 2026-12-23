import { useSessionGuard } from '../../hooks/useSessionGuard';
import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ActivityIndicator, Alert, FlatList, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from '../../components/ThemedText';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Coins, Globe, Plus, SlidersHorizontal, X } from 'lucide-react-native';
import { FadeIn, Pressy } from '../../components/ui';
import { getCountryByCode } from '../../data/countries';
import { getRegionByKey, regionForCountryCode } from '../../data/regions';
import CountrySheet from '../../components/CountrySheet';
import StoriesStrip from '../../components/StoriesStrip';
import { allStoriesSeen, loadSeenStories, seenStoriesVersion, subscribeSeenStories } from '../../services/storySeenStore';
import { useUser } from '../../context/UserContext';
import { isConsumer } from '../../models/userModel';
import { COLORS } from '../../theme/COLORS';
import { discoveryService } from '../../services/discoveryService';
import { creditWalletService } from '../../services/creditWalletService';
import { rewardsService } from '../../services/rewardsService';
import { memberJourneyService } from '../../services/memberJourneyService';
import DiscoveryFilterModal from '../../components/DiscoveryFilterModal';
import PersonCard, { personGrid } from '../../components/PersonCard';
import FlashSalePopup from '../../components/FlashSalePopup';
import { JourneyPill } from '../../components/MemberGoalsCard';
import DailyCheckInPopup from '../../components/DailyCheckInPopup';
import SponsoredCallInviteBanner from '../../components/SponsoredCallInviteBanner';
import { useDiscoveryFilters, EMPTY_DISCOVERY_FILTERS } from '../../hooks/useDiscoveryFilters';
import { useRotatingHostPhoto } from '../../hooks/useRotatingHostPhoto';
import { filterDiscoveryHosts, discoveryFilterCount } from '../../utils/discoveryFilters';
import { getHostCardLabels, hostCardAction, perkBadge } from '../../components/HostCard';
import { startVideoCall } from '../../services/callNavigationService';
import { rewardDescription } from '../../utils/rewardText';

const TABS = ['For You', 'New', 'Following'];
const TAB_LABELS = { 'For You': 'For you', New: 'New', Following: 'Following' };
// Pop-ups show at most once per app launch, so the feed is never interrupted twice.
const shownThisLaunch = { daily: false, flash: false };

const STATUS = { online: { text: 'Online', color: COLORS.online }, busy: { text: 'In a call', color: '#F59E0B' }, offline: { text: 'Offline', color: '#8A8290' } };

// A Host who can take a call now gets a video button and their rate; everyone else gets chat.
const HostTile = ({ host, active, onOpen, onCall, onChat }) => {
  const { uri, onError } = useRotatingHostPhoto(host, active);
  const { availability, kind } = hostCardAction(host, { hasMessage: true });
  const rate = getHostCardLabels(host).rate; const callable = kind === 'call'; const perk = perkBadge(host);
  return <PersonCard name={host.username} age={host.age} uri={uri} onImageError={onError} onPress={onOpen} badge={perk && { icon: perk.text.split(' ')[0], label: perk.label }}
    dot={STATUS[availability].color} meta={[getCountryByCode(host.countryCode)?.flag, callable ? rate : STATUS[availability].text].filter(Boolean).join(' ')}
    action={callable ? 'call' : 'chat'} actionLabel={callable ? `Video call ${host.username}, ${rate}` : `Message ${host.username}`} onAction={callable ? onCall : onChat} />;
};

const HomeScreen = ({ navigation }) => {
  const { user } = useUser(); const credits = Number(user?.wallet?.creditBalance) || 0; const consumer = isConsumer(user);
  const insets = useSafeAreaInsets();
  const request = useRef(0);
  const [activeTab, setActiveTab] = useState('For You'); const [hosts, setHosts] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const [filters, setFilters] = useDiscoveryFilters(); const focused = useIsFocused(); const [filterOpen, setFilterOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [countryOpen, setCountryOpen] = useState(false); const [fallbackSeen, setFallbackSeen] = useState('');
  const seenVersion = useSyncExternalStore(subscribeSeenStories, seenStoriesVersion, seenStoriesVersion);
  const [popup, setPopup] = useState(null); const [daily, setDaily] = useState(null); const [claiming, setClaiming] = useState(false); const [offer, setOffer] = useState(null);
  const current = useSessionGuard('', focused);
  // Coming back from a profile refreshes quietly, so the grid keeps its place.
  const shownKey = useRef(''); const feedKey = `${user?.uid || ''}:${activeTab}`;
  const loadHosts = useCallback(async () => {
    const version = ++request.current; const live = () => current() && version === request.current;
    if (shownKey.current !== feedKey) { shownKey.current = ''; setHosts([]); setLoading(true); }
    setError('');
    try {
      const result = activeTab === 'Following' ? await discoveryService.getFollowingHosts() : activeTab === 'New' ? await discoveryService.getNewHosts() : await discoveryService.getApprovedHosts();
      if (live()) { shownKey.current = feedKey; setHosts(result); }
    } catch (e) { if (live()) { shownKey.current = ''; setHosts([]); setError('Hosts could not be loaded. Try again.'); } }
    finally { if (live()) { setLoading(false); setRefreshing(false); } }
  }, [activeTab, current, feedKey]);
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
  const placeHosts = useMemo(() => filterDiscoveryHosts(hosts, { ...filters, country: null, region: '' }), [hosts, filters]);
  const empty = error || (activeTab === 'Following' ? 'Follow Hosts to see them here.' : activeTab === 'New' ? 'No Hosts were approved in the last 14 days.' : 'No Hosts match your filters right now.');
  return <View style={styles.container}>
    <View style={[styles.top, { paddingTop: Math.max(insets.top, 12) + 4 }]}>
      <View style={styles.tabs} accessibilityRole="tablist">{TABS.map((tab) => <TouchableOpacity key={tab} accessibilityRole="tab" accessibilityLabel={tab} accessibilityState={{ selected: activeTab === tab }} onPress={() => setActiveTab(tab)} style={styles.tab}><Text style={[styles.tabText, activeTab === tab && styles.tabOn]}>{TAB_LABELS[tab]}</Text>{activeTab === tab && <FadeIn from={0} duration={200}><View style={styles.underline} /></FadeIn>}</TouchableOpacity>)}</View>
      <View style={styles.topRow}>
        {consumer ? <TouchableOpacity accessibilityLabel={`${credits} Credits, recharge`} style={styles.credits} onPress={() => navigation.navigate('RechargeHub')}><Coins color={COLORS.secondary} size={16} /><Text style={styles.creditsText}>{credits.toLocaleString()}</Text><View style={styles.plus}><Plus color="#FFFFFF" size={12} strokeWidth={3} /></View></TouchableOpacity> : <View />}
        <View style={styles.topRight}>
          {consumer ? <JourneyPill journey={journey} onPress={() => navigation.navigate('MemberJourney')} /> : null}
          <Pressy scaleTo={0.9} accessibilityRole="button" accessibilityLabel={otherFilterCount ? `Filters, ${otherFilterCount} applied` : 'Filters'} onPress={() => setFilterOpen(true)} style={[styles.globe, otherFilterCount > 0 && styles.filterOn]}><SlidersHorizontal color="#FFFFFF" size={18} />{otherFilterCount > 0 && <Text style={styles.filterOnText}>{otherFilterCount}</Text>}</Pressy>
          <Pressy scaleTo={0.9} accessibilityRole="button" accessibilityLabel={place ? `Country filter, ${placeLabel.trim()}` : 'Filter by country'} onPress={() => setCountryOpen(true)} style={[styles.globe, place && styles.globeOn]}><Globe color="#FFFFFF" size={19} /></Pressy>
        </View>
      </View>
      {place ? <FadeIn from={-6} duration={220} style={styles.placeRow}><View style={styles.placePill}><Text style={styles.placeText} numberOfLines={1}>{placeLabel.trim()}</Text><TouchableOpacity accessibilityLabel="Remove country filter" hitSlop={10} onPress={() => setPlace({ country: null, region: '' })} style={styles.placeX}><X color="#FFFFFF" size={12} strokeWidth={3} /></TouchableOpacity></View></FadeIn> : null}
      {widened && fallbackSeen !== filters.country.cca2 ? <FadeIn from={-10} style={styles.toast}><Text style={{ fontSize: 22 }}>{filters.country.flag}</Text><View style={{ flex: 1 }}><Text style={styles.toastTitle}>No one in {filters.country.name} is here right now</Text><Text style={styles.toastText}>We're showing {fallbackRegion.name} instead.</Text></View><TouchableOpacity accessibilityLabel="Dismiss" hitSlop={8} onPress={() => setFallbackSeen(filters.country.cca2)}><X color={COLORS.textSecondary} size={16} /></TouchableOpacity></FadeIn> : null}
      <SponsoredCallInviteBanner navigation={navigation} />
    </View>
    {loading ? <View style={styles.center}><ActivityIndicator color={COLORS.primary} size="large" /></View>
      : visibleHosts.length ? <FlatList data={visibleHosts} keyExtractor={(item) => item.uid} numColumns={2} columnWrapperStyle={personGrid.row} contentContainerStyle={personGrid.content} showsVerticalScrollIndicator={false}
        refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadHosts(); }} initialNumToRender={6} windowSize={5}
        ListHeaderComponent={storyHosts.length ? <View style={styles.stories}><StoriesStrip hosts={storyHosts} isSeen={storySeen} onOpen={openStories} /></View> : null}
        renderItem={({ item }) => <HostTile host={item} active={focused} onOpen={() => navigation.navigate('UserProfile', { userId: item.uid })}
          onChat={() => navigation.navigate('ChatDetail', { userId: item.uid, name: item.username })} onCall={() => startVideoCall({ navigation, isCurrent: current, creator: item })} />} />
      : <View style={styles.center}><SlidersHorizontal color={COLORS.primary} size={38} /><Text style={styles.emptyTitle}>Nothing to show</Text><Text style={styles.emptyText}>{empty}</Text>
        {!!error && <TouchableOpacity onPress={loadHosts}><Text style={styles.clear}>Try again</Text></TouchableOpacity>}
        {activeFilterCount > 0 && <TouchableOpacity onPress={() => setFilters(EMPTY_DISCOVERY_FILTERS)}><Text style={styles.clear}>Clear filters</Text></TouchableOpacity>}</View>}
    <DiscoveryFilterModal visible={filterOpen} value={filters} onClose={() => setFilterOpen(false)} onApply={setFilters} languages={[...new Set(hosts.flatMap((host) => host.languages || []))].sort()} />
    <CountrySheet visible={countryOpen} onClose={() => setCountryOpen(false)} hosts={placeHosts} value={filters} onApply={setPlace} />
    <DailyCheckInPopup visible={popup === 'daily'} dashboard={daily} claiming={claiming} onClaim={claimDaily} onClose={() => setPopup(null)} />
    <FlashSalePopup visible={popup === 'flash'} sale={offer?.sale} packages={offer?.packages} onClose={() => setPopup('done')} onTopUp={() => { setPopup('done'); navigation.navigate('RechargeHub'); }} />
  </View>;
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30 },
  top: { paddingHorizontal: 16, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  stories: { marginTop: -10, marginBottom: 12 },
  tabs: { flexDirection: 'row', justifyContent: 'center', gap: 22 }, tab: { alignItems: 'center', paddingVertical: 4 },
  tabText: { color: 'rgba(255,255,255,.7)', fontSize: 16, fontWeight: '700' }, tabOn: { color: '#FFFFFF' },
  underline: { height: 2, width: 28, borderRadius: 1, backgroundColor: '#FFFFFF', marginTop: 4 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  credits: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 38, paddingLeft: 12, paddingRight: 6, borderRadius: 14, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  creditsText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 }, plus: { width: 26, height: 26, borderRadius: 13, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  globe: { width: 38, height: 38, borderRadius: 14, backgroundColor: 'rgba(26,24,29,0.85)', borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center' },
  globeOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  placeRow: { flexDirection: 'row', marginTop: 10 },
  placePill: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 32, paddingLeft: 11, paddingRight: 6, borderRadius: 16, backgroundColor: 'rgba(43,23,32,0.92)', borderWidth: 1, borderColor: COLORS.primary, maxWidth: '100%' },
  placeText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800', flexShrink: 1 },
  placeX: { width: 20, height: 20, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  toast: { marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 16, backgroundColor: 'rgba(20,18,22,0.94)', borderWidth: 1, borderColor: COLORS.border },
  toastTitle: { color: COLORS.text, fontSize: 13, fontWeight: '800' }, toastText: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },
  filterOn: { flexDirection: 'row', gap: 5, width: 'auto', paddingHorizontal: 11, backgroundColor: COLORS.primary, borderColor: COLORS.primary }, filterOnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  emptyTitle: { color: COLORS.text, fontSize: 21, fontWeight: '800', marginTop: 12 }, emptyText: { color: COLORS.textSecondary, textAlign: 'center', marginTop: 7, lineHeight: 20 }, clear: { color: COLORS.primary, fontWeight: '800', marginTop: 14 },
});
export default HomeScreen;
