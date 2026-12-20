import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ChevronLeft, ChevronRight, ImagePlus, Trash2 } from 'lucide-react-native';
import { Text } from '../../components/ThemedText';
import { Button, Pressy } from '../../components/ui';
import { useUser } from '../../context/UserContext';
import { useSessionGuard } from '../../hooks/useSessionGuard';
import { dbService } from '../../services/firebaseService';
import { mediaService } from '../../services/mediaService';
import { isApprovedHost } from '../../models/userModel';
import { COLORS } from '../../theme/COLORS';

export const GALLERY_LIMIT = 9;

// Gallery entries were saved as plain URLs or as { url, path, visibility }.
export const normalizeGallery = (items) => (Array.isArray(items) ? items : [])
  .map((item) => (typeof item === 'string' ? { url: item, visibility: 'public' } : item))
  .filter((item) => item && typeof item.url === 'string' && /^https:\/\//.test(item.url))
  .map((item) => ({ url: item.url, ...(item.path ? { path: item.path } : {}), visibility: item.visibility || 'public' }));

export const moveItem = (items, from, to) => {
  if (to < 0 || to >= items.length || from === to) return items;
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
};

// Verified Hosts add, remove and reorder their profile photos at any time.
// The first photo leads the gallery on Discover and the Host's profile.
const ManageGalleryScreen = () => {
  const { user, refreshUser } = useUser();
  const current = useSessionGuard('', true);
  const [gallery, setGallery] = useState(() => normalizeGallery(user?.hostProfile?.gallery));
  const [busy, setBusy] = useState('');
  const saving = useRef(false);
  useEffect(() => { if (!saving.current) setGallery(normalizeGallery(user?.hostProfile?.gallery)); }, [user?.hostProfile?.gallery]);

  if (!isApprovedHost(user)) return <View style={styles.center}><Text style={styles.empty}>Your gallery opens once you're a verified Host.</Text></View>;

  const save = async (next, kind) => {
    if (saving.current) return false;
    saving.current = true; setBusy(kind);
    const previous = gallery;
    setGallery(next);
    try {
      await dbService.updateUserProfile(user.uid, { hostProfile: { gallery: next }, updatedAt: new Date() });
      refreshUser?.({ recoverOnFailure: true })?.catch?.(() => undefined);
      return true;
    } catch (_) {
      if (current()) { setGallery(previous); Alert.alert('Not saved', 'Your gallery could not be updated. Please try again.'); }
      return false;
    } finally { saving.current = false; if (current()) setBusy(''); }
  };

  const add = async () => {
    if (busy) return;
    if (gallery.length >= GALLERY_LIMIT) { Alert.alert('Gallery full', `You can have up to ${GALLERY_LIMIT} photos. Remove one to add another.`); return; }
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) { Alert.alert('Photos access needed', 'Allow access to your photos to add them to your gallery.'); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.85 });
    if (result.canceled || !result.assets?.[0] || !current()) return;
    setBusy('add');
    try {
      const media = await mediaService.uploadUserMedia({ asset: result.assets[0], category: 'gallery', kind: 'image', isCurrent: current });
      if (!current()) return;
      setBusy('');
      const saved = await save([...gallery, { url: media.url, path: media.path, visibility: 'public' }], 'add');
      if (!saved) mediaService.deleteOwnedMedia(media.path).catch(() => undefined);
    } catch (error) {
      if (current()) { setBusy(''); Alert.alert('Photo not added', error?.message || 'Please try again.'); }
    }
  };

  const remove = (index) => Alert.alert('Remove this photo?', 'It will no longer show on your profile.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Remove', style: 'destructive', onPress: async () => {
      const item = gallery[index];
      if (await save(gallery.filter((_, i) => i !== index), 'remove') && item?.path) mediaService.deleteOwnedMedia(item.path).catch(() => undefined);
    } },
  ]);

  return <ScrollView style={styles.container} contentContainerStyle={styles.content}>
    <Button title={busy === 'add' ? 'Uploading…' : 'Add a photo'} icon={ImagePlus} loading={busy === 'add'} disabled={Boolean(busy)} onPress={add} />
    <Text style={styles.hint}>{`${gallery.length} of ${GALLERY_LIMIT} photos. Use the arrows to change the order; the first photo shows first on your profile.`}</Text>
    {busy && busy !== 'add' ? <ActivityIndicator color={COLORS.primary} style={{ marginTop: 10 }} /> : null}
    {gallery.length ? <View style={styles.grid}>{gallery.map((item, index) => (
      <View key={item.path || item.url} style={styles.tile}>
        <Image source={{ uri: item.url }} style={styles.image} />
        {index === 0 ? <Text style={styles.first}>First</Text> : null}
        <View style={styles.controls}>
          <Pressy accessibilityLabel={`Move photo ${index + 1} earlier`} disabled={Boolean(busy) || index === 0} onPress={() => save(moveItem(gallery, index, index - 1), 'move')} style={[styles.control, index === 0 && styles.off]}><ChevronLeft color="#FFFFFF" size={18} /></Pressy>
          <Pressy accessibilityLabel={`Remove photo ${index + 1}`} disabled={Boolean(busy)} onPress={() => remove(index)} style={styles.control}><Trash2 color="#FFFFFF" size={16} /></Pressy>
          <Pressy accessibilityLabel={`Move photo ${index + 1} later`} disabled={Boolean(busy) || index === gallery.length - 1} onPress={() => save(moveItem(gallery, index, index + 1), 'move')} style={[styles.control, index === gallery.length - 1 && styles.off]}><ChevronRight color="#FFFFFF" size={18} /></Pressy>
        </View>
      </View>
    ))}</View> : <Text style={styles.empty}>No gallery photos yet. Add some so members can see more of you.</Text>}
  </ScrollView>;
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background }, content: { paddingHorizontal: 18, paddingTop: 8, paddingBottom: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: COLORS.background },
  hint: { color: COLORS.textSecondary, fontSize: 12.5, lineHeight: 18, marginTop: 10, marginBottom: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { width: '31.5%', aspectRatio: 0.75, borderRadius: 14, overflow: 'hidden', backgroundColor: COLORS.surface },
  image: { width: '100%', height: '100%' },
  first: { position: 'absolute', left: 6, top: 6, backgroundColor: COLORS.primary, color: '#FFFFFF', fontSize: 10.5, fontWeight: '800', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999, overflow: 'hidden' },
  controls: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', justifyContent: 'space-between', padding: 4, backgroundColor: 'rgba(0,0,0,0.45)' },
  control: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' }, off: { opacity: 0.3 },
  empty: { color: COLORS.textSecondary, fontSize: 13, textAlign: 'center', marginTop: 20 },
});

export default ManageGalleryScreen;
