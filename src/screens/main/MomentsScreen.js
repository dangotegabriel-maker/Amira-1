import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Image } from 'expo-image';
import { Images, PlayCircle } from 'lucide-react-native';
import { Avatar, Button, EmptyState, Pressy, Screen, Segmented, Shade, UI } from '../../components/ui';
import { discoveryService } from '../../services/discoveryService';

// Moments are a Host's Stories after their 24 hours are up, plus any saved
// Moments. They come from the same server list that powers Discover.
export const momentsFromHosts = (hosts = []) => (Array.isArray(hosts) ? hosts : []).flatMap((host) =>
  (Array.isArray(host?.moments) ? host.moments : [])
    .filter((moment) => moment && typeof moment.uri === 'string' && moment.uri)
    .map((moment) => ({
      key: `${host.uid}:${moment.id || moment.uri}`,
      uri: moment.uri,
      type: moment.type === 'video' ? 'video' : 'image',
      hostId: host.uid,
      hostName: host.username || 'Host',
      hostPhoto: host.profilePic || '',
    })));

const MomentsScreen = ({ navigation }) => {
  const [tab, setTab] = useState('foryou');
  const [state, setState] = useState({ loading: true, error: false, items: [] });
  const request = useRef(0);
  const { width } = useWindowDimensions();
  const tile = Math.floor((width - 18 * 2 - 10) / 2);

  const load = useCallback(async (which = tab) => {
    const id = ++request.current;
    setState((prev) => ({ ...prev, loading: true, error: false }));
    try {
      const hosts = which === 'following' ? await discoveryService.getFollowingHosts() : await discoveryService.getApprovedHosts();
      if (id === request.current) setState({ loading: false, error: false, items: momentsFromHosts(hosts) });
    } catch (_) {
      if (id === request.current) setState({ loading: false, error: true, items: [] });
    }
  }, [tab]);

  useFocusEffect(useCallback(() => { load(tab); return () => { request.current += 1; }; }, [load, tab]));

  const body = () => {
    if (state.loading && !state.items.length) return <View style={styles.center}><ActivityIndicator color={UI.acc} /></View>;
    if (state.error) return <View style={styles.center}><EmptyState icon={Images} title="Moments could not be loaded" action={<Button variant="ghost" title="Try again" onPress={() => load(tab)} />} /></View>;
    if (!state.items.length) {
      return <View style={styles.center}><EmptyState icon={Images} title="No Moments yet" sub={tab === 'following' ? 'Follow Hosts to see their Moments here.' : 'When Hosts share Stories, they stay here as Moments after 24 hours.'} /></View>;
    }
    return <FlatList
      data={state.items}
      keyExtractor={(item) => item.key}
      numColumns={2}
      columnWrapperStyle={{ gap: 10 }}
      contentContainerStyle={{ gap: 10, paddingBottom: 30, paddingTop: 12 }}
      refreshing={state.loading}
      onRefresh={() => load(tab)}
      renderItem={({ item }) => (
        <Pressy accessibilityLabel={`Moment from ${item.hostName}`} onPress={() => navigation.navigate('UserProfile', { userId: item.hostId, name: item.hostName })}
          style={[styles.tile, { width: tile, height: Math.round(tile * 1.4) }]}>
          {item.type === 'image'
            ? <Image source={{ uri: item.uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
            : <View style={[StyleSheet.absoluteFill, styles.video]}><PlayCircle color="#FFFFFF" size={38} /></View>}
          <Shade />
          <View style={styles.meta}>
            <Avatar uri={item.hostPhoto} name={item.hostName} size={24} />
            <Text style={styles.name} numberOfLines={1}>{item.hostName}</Text>
          </View>
        </Pressy>
      )}
    />;
  };

  return <Screen scroll={false} testID="moments">
    <Segmented options={[{ key: 'foryou', label: 'For you' }, { key: 'following', label: 'Following' }]} value={tab} onChange={setTab} />
    {body()}
  </Screen>;
};

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', paddingBottom: 60 },
  tile: { borderRadius: 16, overflow: 'hidden', backgroundColor: '#1A181D' },
  video: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#2A2230' },
  meta: { position: 'absolute', left: 8, right: 8, bottom: 8, flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { color: '#FFFFFF', fontWeight: '700', fontSize: 13, flexShrink: 1 },
});

export default MomentsScreen;
