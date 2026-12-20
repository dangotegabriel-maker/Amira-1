import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, View } from 'react-native';
import { Camera, Clock, LayoutGrid } from 'lucide-react-native';
import { Button, FadeIn, Pressy, SectionLabel } from '../../components/ui';
import { Text } from '../../components/ThemedText';
import { useIsFocused } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { useSessionGuard } from '../../hooks/useSessionGuard';
import { storyService, timeLeftLabel } from '../../services/storyService';
import { COLORS } from '../../theme/COLORS';

const asPublic = (items) => (items || []).map((item) => ({ ...item, visibility: 'public' }));

// Host-only: post stories, see how long each has left, and browse Moments.
const MyStoriesScreen = ({ navigation }) => {
  const focused = useIsFocused();
  const current = useSessionGuard('', focused);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setError('');
    try { const value = await storyService.mine(); if (current()) setData({ live: asPublic(value.live), moments: asPublic(value.moments) }); }
    catch (e) { if (current()) setError(e?.message || 'Stories could not be loaded.'); }
  }, [current]);
  useEffect(() => { if (focused) load(); }, [focused, load]);

  const pick = async (kind) => {
    if (busy) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) { Alert.alert('Photos access needed', 'Allow access to your photos to post a story.'); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: kind === 'video' ? ImagePicker.MediaTypeOptions.Videos : ImagePicker.MediaTypeOptions.Images, quality: 0.85, videoMaxDuration: 30 });
    if (result.canceled || !result.assets?.[0] || !current()) return;
    const keepAsMoment = await new Promise((resolve) => Alert.alert('Where should this go?', 'Pick how long people can see it.', [
      { text: 'Just 24 hours', sub: 'Shows in Stories, then disappears', icon: Clock, onPress: () => resolve(false) },
      { text: 'Keep as Moment', sub: 'Stays on your profile after 24 hours', icon: LayoutGrid, onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(null), badge: '📸', confirmText: 'Post' }));
    if (keepAsMoment === null || !current()) return;
    setBusy(true);
    try { await storyService.post({ asset: result.assets[0], kind, keepAsMoment, isCurrent: current }); if (current()) await load(); }
    catch (e) { if (current()) Alert.alert('Story not posted', e?.message || 'Please try again.'); }
    finally { if (current()) setBusy(false); }
  };
  const add = () => Alert.alert('Post a story', 'Stories stay up for 24 hours. You choose whether each one then stays as a Moment.', [
    { text: 'Photo', onPress: () => pick('image') },
    { text: 'Video (up to 30s)', onPress: () => pick('video') },
    { text: 'Cancel', style: 'cancel' },
  ]);
  const remove = (item) => Alert.alert('Delete this story?', 'It will be removed from your profile and Moments.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: async () => { try { await storyService.remove(item.id); if (current()) await load(); } catch (e) { if (current()) Alert.alert('Not deleted', 'Please try again.'); } } },
  ]);
  const open = (items, index, moments) => navigation.navigate('StoryViewer', { stories: [...items.slice(index), ...items.slice(0, index)], userName: 'My story', ...(moments ? { moments: true } : {}) });

  const Tile = ({ item, items, index, moments }) => (
    <FadeIn index={index} style={styles.tile}><Pressy outerStyle={{ flex: 1 }} style={{ flex: 1 }} onPress={() => open(items, index, moments)} onLongPress={() => remove(item)} accessibilityLabel={moments ? 'Open Moment' : `Open story, ${timeLeftLabel(item.expiresAtMs)}`} accessibilityHint="Long press to delete">
      {item.type === 'image' ? <Image source={{ uri: item.uri }} style={styles.tileImage} /> : <View style={[styles.tileImage, styles.video]}><Text style={styles.videoText}>Video</Text></View>}
      {!moments && <Text style={styles.left}>{timeLeftLabel(item.expiresAtMs)}</Text>}
    </Pressy></FadeIn>
  );

  return <ScrollView style={styles.container} contentContainerStyle={styles.content}>
    <Button title="Post a story" icon={Camera} accessibilityLabel="Post a story" loading={busy} onPress={add} />
    <Text style={styles.hint}>Stories show on Discover and your profile for 24 hours. Keep any you like as Moments. Long press to delete.</Text>
    {error ? <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text><Pressy onPress={load}><Text style={styles.retry}>Try again</Text></Pressy></View> : null}
    {!data && !error ? <ActivityIndicator style={{ marginTop: 40 }} color={COLORS.primary} /> : null}
    {data && <>
      <SectionLabel>Live now · 24h</SectionLabel>
      {data.live.length ? <View style={styles.grid}>{data.live.map((item, index) => <Tile key={item.id} item={item} items={data.live} index={index} />)}</View> : <Text style={styles.empty}>No live stories.</Text>}
      <SectionLabel>Moments</SectionLabel>
      {data.moments.length ? <View style={styles.grid}>{data.moments.map((item, index) => <Tile key={item.id} item={item} items={data.moments} index={index} moments />)}</View> : <Text style={styles.empty}>Stories you keep as Moments appear here after 24 hours.</Text>}
    </>}
  </ScrollView>;
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background }, content: { paddingHorizontal: 18, paddingTop: 8, paddingBottom: 40 },
  hint: { color: COLORS.textSecondary, fontSize: 12.5, lineHeight: 18, marginTop: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, tile: { width: '31.5%', aspectRatio: 0.62, borderRadius: 14, overflow: 'hidden', backgroundColor: COLORS.surface },
  tileImage: { width: '100%', height: '100%' }, video: { alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.primarySoft }, videoText: { color: COLORS.text, fontWeight: '800' },
  left: { position: 'absolute', left: 6, top: 6, backgroundColor: COLORS.primary, color: '#FFFFFF', fontSize: 10.5, fontWeight: '800', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999, overflow: 'hidden' },
  empty: { color: COLORS.textSecondary, fontSize: 13 }, errorBox: { marginTop: 16, alignItems: 'center', gap: 6 }, errorText: { color: COLORS.text }, retry: { color: COLORS.primary, fontWeight: '800' },
});

export default MyStoriesScreen;
