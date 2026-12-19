import { COLORS } from '../../theme/COLORS';
import { withRouteSafety, backOrMain } from '../../navigation/routeSafety';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, AppState, Easing, PanResponder, View, StyleSheet, TouchableOpacity, Dimensions } from 'react-native';
import { Text } from '../../components/ThemedText';
import { useIsFocused } from '@react-navigation/native';
import { Image } from 'expo-image';
import { VideoView, useVideoPlayer } from 'expo-video';
import { Gift, Video, X } from 'lucide-react-native';
import { Gradient, Pressy, useInsets } from '../../components/ui';
import GiftTray from '../../components/GiftTray';
import { getHostCardLabels, hostCardAction } from '../../components/HostCard';
import { getCountryByCode } from '../../data/countries';
import { followService } from '../../services/followService';
import { startVideoCall } from '../../services/callNavigationService';
import { markStorySeen } from '../../services/storySeenStore';
import { useSessionGuard } from '../../hooks/useSessionGuard';

const ageLabel = (ms) => ms < 3600000 ? `${Math.max(1, Math.round(ms / 60000))}m` : ms < 86400000 ? `${Math.round(ms / 3600000)}h` : `${Math.round(ms / 86400000)}d`;

// Each dash fills smoothly when its story opens.
const ProgressDash = ({ state }) => {
  const v = React.useRef(new Animated.Value(state === 'done' ? 1 : 0)).current;
  useEffect(() => {
    if (state === 'now') { v.setValue(0); Animated.timing(v, { toValue: 1, duration: 450, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }
    else v.setValue(state === 'done' ? 1 : 0);
  }, [state, v]);
  return <View style={styles.progressTrack}><Animated.View style={[styles.progressFill, { transform: [{ scaleX: v }] }]} /></View>;
};

const { width } = Dimensions.get('window');

const VideoStoryMedia = ({ uri }) => {
  const focused = useIsFocused();
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const player = useVideoPlayer(uri || '', (playerInstance) => {
    playerInstance.loop = false;
  });
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      // Pause immediately, before a render/effect can resume playback.
      if (state !== 'active') player.pause();
      setForeground(state === 'active');
    });
    return () => subscription.remove();
  }, [player]);
  useEffect(() => {
    if (focused && foreground) player.play();
    else player.pause();
    return () => player.pause();
  }, [player, focused, foreground]);

  return (
    <VideoView
      style={styles.media}
      player={player}
      contentFit="cover"
      nativeControls={false}
    />
  );
};

const StoryMedia = ({ story }) => {
  if (story?.type === 'video') {
    return <VideoStoryMedia uri={story?.uri} />;
  }

  return <Image source={{ uri: story?.uri }} style={styles.media} contentFit="cover" />;
};

// One entry per Host: either a queue from the For You strip, or the single
// Host the older routes (profile, Explore) pass in.
const entryFromHost = (host) => ({ host, stories: host.stories || [], userName: host.username || 'Story', userId: host.uid || null, avatar: host.profilePic || null });

const StoryViewerScreen = ({ route = {}, navigation }) => {
  const params = route.params || {};
  const queue = useMemo(() => (Array.isArray(params.queue) && params.queue.length
    ? params.queue.map(entryFromHost)
    : [{ host: params.host || null, stories: params.stories || [], userName: params.userName || 'Story', userId: params.userId || null, avatar: params.avatar || null }]), [params.queue, params.host, params.stories, params.userName, params.userId, params.avatar]);
  const [hostIndex, setHostIndex] = useState(() => Math.min(Math.max(0, Number(params.startIndex) || 0), Math.max(0, queue.length - 1)));
  const entry = queue[hostIndex] || queue[0];
  const stories = entry.stories;
  const userName = entry.userName;
  const hostUid = entry.userId;
  const avatar = entry.avatar;
  const host = entry.host;
  const insets = useInsets();
  const current = useSessionGuard(`story:${hostUid || ''}`, true);
  const [giftOpen, setGiftOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [following, setFollowing] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setIndex(0); }, [stories]);
  useEffect(() => (hostUid && followService.subscribeRelationship ? followService.subscribeRelationship(hostUid, (value) => setFollowing(Boolean(value?.following)), () => {}) : undefined), [hostUid]);
  const toggleFollow = async () => {
    if (busy || !hostUid) return; setBusy(true);
    try { const next = following ? await followService.unfollow(hostUid) : await followService.follow(hostUid); if (current()) setFollowing(Boolean(next)); } catch (e) { /* the profile screen shows follow errors */ } finally { if (current()) setBusy(false); }
  };

  const selectedStory = stories[index];
  const created = Number(selectedStory?.createdAtMs);
  const age = Number.isFinite(created) ? ageLabel(now - created) : '';
  // Moments are past stories, so they play without the 24-hour check.
  const moments = params.moments === true;
  const currentStory = selectedStory && (moments || (Number.isFinite(selectedStory.expiresAtMs) && selectedStory.expiresAtMs > now)) ? selectedStory : null;
  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const remaining = selectedStory?.expiresAtMs - Date.now();
    const timer = remaining > 0 ? setTimeout(update, Math.min(remaining, 2147483647)) : undefined;
    const subscription = AppState.addEventListener('change', update);
    return () => { clearTimeout(timer); subscription.remove(); };
  }, [selectedStory]);
  useEffect(() => { if (currentStory && !moments) markStorySeen(currentStory.id || currentStory.uri); }, [currentStory, moments]);

  const close = () => backOrMain(navigation);
  const nextHost = () => { if (hostIndex < queue.length - 1) setHostIndex((value) => value + 1); else close(); };
  const previousHost = () => { if (hostIndex > 0) setHostIndex((value) => value - 1); };
  const goNext = () => {
    if (index < stories.length - 1) {
      setIndex((value) => value + 1);
      return;
    }
    nextHost();
  };

  const goPrevious = () => {
    if (index > 0) setIndex((value) => value - 1);
    else previousHost();
  };

  // Swipe left or right for the next or previous Host, swipe down to close.
  const drag = useRef(new Animated.ValueXY()).current;
  const handlers = useRef({});
  handlers.current = { nextHost, previousHost, close };
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 14 || g.dy > 14,
    onPanResponderMove: (_, g) => drag.setValue({ x: Math.abs(g.dx) > Math.abs(g.dy) ? g.dx : 0, y: g.dy > 0 && g.dy > Math.abs(g.dx) ? g.dy : 0 }),
    onPanResponderRelease: (_, g) => {
      const reset = () => Animated.spring(drag, { toValue: { x: 0, y: 0 }, useNativeDriver: true, bounciness: 4 }).start();
      if (g.dy > 110 && g.dy > Math.abs(g.dx)) { handlers.current.close(); return; }
      if (g.dx < -70) { drag.setValue({ x: 0, y: 0 }); handlers.current.nextHost(); return; }
      if (g.dx > 70) { drag.setValue({ x: 0, y: 0 }); handlers.current.previousHost(); return; }
      reset();
    },
    onPanResponderTerminate: () => drag.setValue({ x: 0, y: 0 }),
  }), [drag]);
  const scale = drag.y.interpolate({ inputRange: [0, 300], outputRange: [1, 0.86], extrapolate: 'clamp' });

  if (!currentStory) {
    return (
      <View style={styles.emptyContainer}>
        <TouchableOpacity style={styles.closeButton} onPress={close}>
          <X color="white" size={26} />
        </TouchableOpacity>
        <Text style={styles.emptyText}>No story available</Text>
        {hostIndex < queue.length - 1 ? <TouchableOpacity accessibilityLabel="Next story" onPress={nextHost} style={{ marginTop: 16 }}><Text style={{ color: COLORS.primary, fontWeight: '800' }}>Next story</Text></TouchableOpacity> : null}
      </View>
    );
  }

  const action = host ? hostCardAction(host) : null;
  const callable = action?.kind === 'call';
  const online = action?.availability === 'online';
  const rate = host ? getHostCardLabels(host).rate : '';
  const country = host ? getCountryByCode(host.countryCode) : null;
  const status = action ? (online ? 'Online now' : action.availability === 'busy' ? 'In a call' : '') : '';

  return (
    <View style={styles.container}>
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: drag.x }, { translateY: drag.y }, { scale }] }]} {...pan.panHandlers}>
      <StoryMedia key={currentStory.id || currentStory.uri || `${hostIndex}:${index}`} story={currentStory} />

      <View pointerEvents="none" style={StyleSheet.absoluteFill}><Gradient angle="v" colors={['rgba(0,0,0,0.45)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.7)']} style={StyleSheet.absoluteFill} /></View>
      <View style={[styles.progressRow, { top: insets.top + 8 }]}>
        {stories.map((story, storyIndex) => <ProgressDash key={story.id || story.uri || storyIndex} state={storyIndex < index ? 'done' : storyIndex === index ? 'now' : 'next'} />)}
      </View>

      <View style={styles.tapRow}>
        <TouchableOpacity accessibilityLabel="Previous story" style={styles.tapZone} onPress={goPrevious} activeOpacity={1} />
        <TouchableOpacity accessibilityLabel="Next story" style={styles.tapZone} onPress={goNext} activeOpacity={1} />
      </View>

      <View style={[styles.header, { top: insets.top + 20 }]}>
        <Pressy outerStyle={{ flex: 1 }} accessibilityLabel={`Open ${userName} profile`} onPress={() => hostUid && navigation.navigate('UserProfile', { userId: hostUid })} style={styles.who}>
          {avatar ? <Image source={{ uri: avatar }} style={styles.avatar} /> : null}
          <View style={{ flexShrink: 1 }}>
            <Text style={styles.userName} numberOfLines={1}>{userName}{country?.flag ? ` ${country.flag}` : ''}</Text>
            <View style={styles.subRow}>{age ? <Text style={styles.age}>{age}</Text> : null}{status ? <>{age ? <Text style={styles.age}>·</Text> : null}{online ? <View style={styles.dot} /> : null}<Text style={styles.age}>{status}</Text></> : null}</View>
          </View>
        </Pressy>
        {hostUid ? <Pressy accessibilityLabel={following ? `Unfollow ${userName}` : `Follow ${userName}`} onPress={toggleFollow} style={[styles.follow, following && styles.following]}><Text style={styles.followText}>{following ? 'Following' : 'Follow'}</Text></Pressy> : null}
        <TouchableOpacity accessibilityLabel="Close story" style={styles.closeTap} onPress={close}>
          <X color="white" size={26} />
        </TouchableOpacity>
      </View>

      {hostUid ? <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
        <View style={styles.replyRow}>
          <Pressy outerStyle={{ flex: 1 }} accessibilityLabel={`Reply to ${userName}`} style={styles.reply} onPress={() => navigation.navigate('ChatDetail', { userId: hostUid, name: userName })}><Text style={styles.replyText}>Reply to {userName}…</Text></Pressy>
          <Pressy accessibilityLabel={`Send ${userName} a gift`} onPress={() => setGiftOpen(true)}><Gradient colors={[COLORS.secondary, '#FF7A3D']} radius={23} style={styles.giftBtn}><Gift color="#FFFFFF" size={22} /></Gradient></Pressy>
        </View>
        {callable ? <Pressy accessibilityLabel={`Video call ${userName}, ${rate}`} onPress={() => startVideoCall({ navigation, isCurrent: current, creator: host })}>
          <Gradient angle="h" colors={[COLORS.primary, '#E0306A']} radius={25} style={styles.callBar}>
            <Video color="#FFFFFF" fill="#FFFFFF" size={20} />
            <Text style={styles.callText}>Video call {userName}</Text>
            <Text style={styles.callRate}>· {rate.replace('/min', ' Credits/min')}</Text>
          </Gradient>
        </Pressy> : null}
      </View> : null}
      </Animated.View>
      {hostUid ? <GiftTray visible={giftOpen} hostUid={hostUid} source="host_profile" onClose={() => setGiftOpen(false)} /> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'black' },
  media: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  progressRow: { position: 'absolute', left: 12, right: 12, flexDirection: 'row' },
  progressTrack: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.35)', marginHorizontal: 2, overflow: 'hidden' },
  progressFill: { height: '100%', width: '100%', backgroundColor: '#FFFFFF', transformOrigin: 'left' },
  header: { position: 'absolute', left: 14, right: 10, height: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  who: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 38, height: 38, borderRadius: 19, borderWidth: 2, borderColor: COLORS.primary },
  userName: { color: 'white', fontSize: 15, fontWeight: '700', maxWidth: width - 140, textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 4 },
  age: { color: '#DDDDDD', fontSize: 12 },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 1 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: COLORS.online },
  follow: { height: 30, paddingHorizontal: 13, borderRadius: 15, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center', marginLeft: 8 },
  following: { backgroundColor: 'rgba(255,255,255,0.2)' },
  followText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  replyRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  callBar: { height: 50, marginTop: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  callText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  callRate: { color: 'rgba(255,255,255,0.85)', fontSize: 12.5, fontWeight: '600' },
  composer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 12, paddingTop: 10 },
  reply: { height: 46, borderRadius: 23, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', paddingHorizontal: 16 },
  replyText: { color: '#DDDDDD', fontSize: 14 },
  giftBtn: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  closeTap: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  tapRow: { ...StyleSheet.absoluteFillObject, flexDirection: 'row', paddingTop: 110, paddingBottom: 150 },
  tapZone: { flex: 1 },
  emptyContainer: { flex: 1, backgroundColor: 'black', justifyContent: 'center', alignItems: 'center' },
  closeButton: { position: 'absolute', top: 54, right: 14, padding: 8 },
  emptyText: { color: 'white', fontSize: 16 },
});

export default withRouteSafety('StoryViewer', StoryViewerScreen);
