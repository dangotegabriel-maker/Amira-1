import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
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
    setBusy(true);
    try { await storyService.post({ asset: result.assets[0], kind, isCurrent: current }); if (current()) await load(); }
    catch (e) { if (current()) Alert.alert('Story not posted', e?.message || 'Please try again.'); }
    finally { if (current()) setBusy(false); }
  };
  const add = () => Alert.alert('Post a story', 'Stories stay up for 24 hours, then move to your Moments.', [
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
    <TouchableOpacity style={styles.tile} onPress={() => open(items, index, moments)} onLongPress={() => remove(item)} accessibilityLabel={moments ? 'Open Moment' : `Open story, ${timeLeftLabel(item.expiresAtMs)}`} accessibilityHint="Long press to delete">
      {item.type === 'image' ? <Image source={{ uri: item.uri }} style={styles.tileImage} /> : <View style={[styles.tileImage, styles.video]}><Text style={styles.videoText}>Video</Text></View>}
      {!moments && <Text style={styles.left}>{timeLeftLabel(item.expiresAtMs)}</Text>}
    </TouchableOpacity>
  );

  return <ScrollView style={styles.container} contentContainerStyle={styles.content}>
    <TouchableOpacity style={[styles.post, busy && styles.postBusy]} onPress={add} disabled={busy} accessibilityLabel="Post a story">
      {busy ? <ActivityIndicator color="white" /> : <Text style={styles.postText}>Post a story</Text>}
    </TouchableOpacity>
    <Text style={styles.hint}>Stories show on Discover and your profile for 24 hours, then move to Moments. Long press to delete.</Text>
    {error ? <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text><TouchableOpacity onPress={load}><Text style={styles.retry}>Try again</Text></TouchableOpacity></View> : null}
    {!data && !error ? <ActivityIndicator style={{ marginTop: 40 }} color={COLORS.primary} /> : null}
    {data && <>
      <Text style={styles.heading}>Live now</Text>
      {data.live.length ? <View style={styles.grid}>{data.live.map((item, index) => <Tile key={item.id} item={item} items={data.live} index={index} />)}</View> : <Text style={styles.empty}>No live stories.</Text>}
      <Text style={styles.heading}>Moments</Text>
      {data.moments.length ? <View style={styles.grid}>{data.moments.map((item, index) => <Tile key={item.id} item={item} items={data.moments} index={index} moments />)}</View> : <Text style={styles.empty}>Your stories will appear here after 24 hours.</Text>}
    </>}
  </ScrollView>;
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background }, content: { padding: 16, paddingBottom: 40 },
  post: { height: 52, borderRadius: 26, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' }, postBusy: { opacity: 0.7 }, postText: { color: 'white', fontWeight: '800', fontSize: 16 },
  hint: { color: COLORS.textSecondary, fontSize: 13, lineHeight: 19, marginTop: 10 },
  heading: { color: COLORS.text, fontSize: 16, fontWeight: '800', marginTop: 22, marginBottom: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, tile: { width: '31.5%', aspectRatio: 0.75, borderRadius: 12, overflow: 'hidden', backgroundColor: COLORS.border },
  tileImage: { width: '100%', height: '100%' }, video: { alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.plum }, videoText: { color: 'white', fontWeight: '800' },
  left: { position: 'absolute', left: 6, bottom: 6, backgroundColor: COLORS.surface, color: COLORS.text, fontSize: 11, fontWeight: '800', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8, overflow: 'hidden' },
  empty: { color: COLORS.textSecondary }, errorBox: { marginTop: 16, alignItems: 'center', gap: 6 }, errorText: { color: COLORS.text }, retry: { color: COLORS.primary, fontWeight: '800' },
});

export default MyStoriesScreen;
