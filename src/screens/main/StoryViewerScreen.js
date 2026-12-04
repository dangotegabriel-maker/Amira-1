import { COLORS } from '../../theme/COLORS';
import { withRouteSafety, backOrMain } from '../../navigation/routeSafety';
import React, { useEffect, useMemo, useState } from 'react';
import { Animated, AppState, Easing, View, StyleSheet, TouchableOpacity, Dimensions } from 'react-native';
import { Text } from '../../components/ThemedText';
import { useIsFocused } from '@react-navigation/native';
import { Image } from 'expo-image';
import { VideoView, useVideoPlayer } from 'expo-video';
import { Gift, X } from 'lucide-react-native';
import { Gradient, Pressy, useInsets } from '../../components/ui';
import GiftTray from '../../components/GiftTray';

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

const StoryViewerScreen = ({ route = {}, navigation }) => {
  const stories = useMemo(() => route.params?.stories || [], [route.params?.stories]);
  const userName = route.params?.userName || 'Story';
  const hostUid = route.params?.userId || null;
  const avatar = route.params?.avatar || null;
  const insets = useInsets();
  const [giftOpen, setGiftOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { setIndex(0); }, [stories]);

  const selectedStory = stories[index];
  const created = Number(selectedStory?.createdAtMs);
  const age = Number.isFinite(created) ? ageLabel(now - created) : '';
  // Moments are past stories, so they play without the 24-hour check.
  const moments = route.params?.moments === true;
  const currentStory = selectedStory && (moments || (Number.isFinite(selectedStory.expiresAtMs) && selectedStory.expiresAtMs > now)) ? selectedStory : null;
  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const remaining = selectedStory?.expiresAtMs - Date.now();
    const timer = remaining > 0 ? setTimeout(update, Math.min(remaining, 2147483647)) : undefined;
    const subscription = AppState.addEventListener('change', update);
    return () => { clearTimeout(timer); subscription.remove(); };
  }, [selectedStory]);

  const goNext = () => {
    if (index < stories.length - 1) {
      setIndex((current) => current + 1);
      return;
    }

    backOrMain(navigation);
  };

  const goPrevious = () => {
    if (index > 0) {
      setIndex((current) => current - 1);
    }
  };

  if (!currentStory) {
    return (
      <View style={styles.emptyContainer}>
        <TouchableOpacity style={styles.closeButton} onPress={() => backOrMain(navigation)}>
          <X color="white" size={26} />
        </TouchableOpacity>
        <Text style={styles.emptyText}>No story available</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StoryMedia key={currentStory.id || currentStory.uri || index} story={currentStory} />

      <View pointerEvents="none" style={StyleSheet.absoluteFill}><Gradient angle="v" colors={['rgba(0,0,0,0.45)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.6)']} style={StyleSheet.absoluteFill} /></View>
      <View style={[styles.progressRow, { top: insets.top + 8 }]}>
        {stories.map((story, storyIndex) => <ProgressDash key={story.id || story.uri || storyIndex} state={storyIndex < index ? 'done' : storyIndex === index ? 'now' : 'next'} />)}
      </View>

      <View style={[styles.header, { top: insets.top + 20 }]}>
        <View style={styles.who}>
          {avatar ? <Image source={{ uri: avatar }} style={styles.avatar} /> : null}
          <Text style={styles.userName} numberOfLines={1}>{userName}</Text>
          {age ? <Text style={styles.age}>{age}</Text> : null}
        </View>
        <TouchableOpacity accessibilityLabel="Close story" style={styles.closeTap} onPress={() => backOrMain(navigation)}>
          <X color="white" size={26} />
        </TouchableOpacity>
      </View>

      <View style={styles.tapRow}>
        <TouchableOpacity style={styles.tapZone} onPress={goPrevious} activeOpacity={1} />
        <TouchableOpacity style={styles.tapZone} onPress={goNext} activeOpacity={1} />
      </View>
      {hostUid ? <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
        <Pressy outerStyle={{ flex: 1 }} accessibilityLabel={`Reply to ${userName}`} style={styles.reply} onPress={() => navigation.navigate('ChatDetail', { userId: hostUid, name: userName })}><Text style={styles.replyText}>Reply to {userName}…</Text></Pressy>
        <Pressy accessibilityLabel={`Send ${userName} a gift`} style={styles.giftBtn} onPress={() => setGiftOpen(true)}><Gift color="#1A1200" size={22} /></Pressy>
      </View> : null}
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
  who: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  avatar: { width: 38, height: 38, borderRadius: 19, borderWidth: 2, borderColor: COLORS.primary },
  userName: { color: 'white', fontSize: 15, fontWeight: '700', maxWidth: width - 140, textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 4 },
  age: { color: '#DDDDDD', fontSize: 12 },
  composer: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 10 },
  reply: { height: 46, borderRadius: 23, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', paddingHorizontal: 16 },
  replyText: { color: '#DDDDDD', fontSize: 14 },
  giftBtn: { width: 46, height: 46, borderRadius: 23, backgroundColor: COLORS.secondary, alignItems: 'center', justifyContent: 'center' },
  closeTap: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  tapRow: { ...StyleSheet.absoluteFillObject, flexDirection: 'row', paddingTop: 110, paddingBottom: 90 },
  tapZone: { flex: 1 },
  emptyContainer: { flex: 1, backgroundColor: 'black', justifyContent: 'center', alignItems: 'center' },
  closeButton: { position: 'absolute', top: 54, right: 14, padding: 8 },
  emptyText: { color: 'white', fontSize: 16 },
});

export default withRouteSafety('StoryViewer', StoryViewerScreen);
