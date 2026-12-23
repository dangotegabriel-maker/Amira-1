import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Image, StyleSheet, View } from 'react-native';
import { Button, Pressy, useInsets } from '../../components/ui';
import { Text } from '../../components/ThemedText';
import { COLORS } from '../../theme/COLORS';
import { hostJourneyService } from '../../services/hostJourneyService';

const fmt = (n) => Number(n || 0).toLocaleString('en-US');
const PLACE = ['🥇', '🥈', '🥉'];
const RANK_NAME = { RISING: 'Rising', STAR: 'Star', DIAMOND: 'Diamond', ICON: 'Icon' };
export const daysLeft = (endsAtMs, now = Date.now()) => { const h = Math.max(0, Math.ceil((endsAtMs - now) / 3600000)); return h >= 24 ? `${Math.floor(h / 24)} d ${h % 24} h` : `${h} h`; };

// Weekly league: hosts of the same rank and country, ranked by HP earned this week.
const HostLeagueScreen = ({ navigation }) => {
  const insets = useInsets();
  const [league, setLeague] = useState(null), [error, setError] = useState(false), [retry, setRetry] = useState(0);
  useEffect(() => {
    let on = true; setError(false);
    hostJourneyService.league().then((v) => on && setLeague(v)).catch(() => on && setError(true));
    return () => { on = false; };
  }, [retry]);
  const header = <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
    <Pressy accessibilityLabel="Back" onPress={() => navigation.goBack()}><Text style={styles.headerTitle}>‹ Weekly league</Text></Pressy>
  </View>;
  if (!league) return <View style={styles.screen}>{header}<View style={styles.center}>
    {error ? <><Text style={styles.muted}>The league could not load.</Text><Button variant="ghost" title="Try again" onPress={() => setRetry((n) => n + 1)} style={{ marginTop: 12 }} /></> : <ActivityIndicator color={COLORS.primary} />}
  </View></View>;
  const prizeFor = (position) => (position <= league.prizes.length ? `${fmt(league.prizes[position - 1])} Credits + 👑` : position <= league.topSpotlight ? `${league.spotlightMinutes} min Spotlight` : '');
  return <View style={styles.screen}>
    {header}
    <FlatList
      data={league.rows}
      keyExtractor={(r) => r.uid}
      contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32 }}
      ListHeaderComponent={<View style={styles.card}>
        <Text style={styles.cardTitle}>{RANK_NAME[league.rank] || league.rank} league · {league.country === 'XX' ? 'Worldwide' : league.country}</Text>
        <Text style={styles.muted}>Ends in {daysLeft(league.endsAtMs)} (Monday, midnight GMT). Prizes are paid when at least {league.minHosts} hosts take part.</Text>
        <Text style={[styles.muted, { marginTop: 6 }]}>You: {league.me.position ? `#${league.me.position}` : 'not ranked yet'} · {fmt(league.me.hp)} HP this week</Text>
      </View>}
      ListEmptyComponent={<Text style={styles.muted}>Earn HP this week to join your league.</Text>}
      renderItem={({ item }) => <View style={[styles.row, item.me && styles.me]}>
        <Text style={styles.place}>{PLACE[item.position - 1] || `#${item.position}`}</Text>
        {item.photo ? <Image source={{ uri: item.photo }} style={styles.photo} /> : <View style={[styles.photo, styles.placeholder]}><Text style={styles.letter}>{item.name?.[0] || '?'}</Text></View>}
        <View style={{ flex: 1 }}><Text style={styles.name} numberOfLines={1}>{item.me ? 'You' : item.name}</Text>
          {prizeFor(item.position) ? <Text style={styles.prize}>{prizeFor(item.position)}</Text> : null}</View>
        <Text style={styles.hp}>{fmt(item.hp)} HP</Text>
      </View>}
    />
  </View>;
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  header: { paddingHorizontal: 16, paddingBottom: 8 },
  headerTitle: { color: COLORS.text, fontSize: 22, fontWeight: '800' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: COLORS.surface, borderRadius: 18, padding: 14, marginBottom: 12 },
  cardTitle: { color: COLORS.text, fontWeight: '800', fontSize: 15, marginBottom: 4 },
  muted: { color: COLORS.textSecondary, fontSize: 12.5, lineHeight: 17 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 14, marginBottom: 6, backgroundColor: COLORS.surface },
  me: { borderWidth: 2, borderColor: COLORS.primary },
  place: { width: 34, textAlign: 'center', color: COLORS.text, fontWeight: '900', fontSize: 15 },
  photo: { width: 40, height: 40, borderRadius: 20 },
  placeholder: { backgroundColor: COLORS.secondarySoft, alignItems: 'center', justifyContent: 'center' },
  letter: { color: COLORS.secondary, fontWeight: '900' },
  name: { color: COLORS.text, fontWeight: '700', fontSize: 14 },
  prize: { color: COLORS.secondary, fontSize: 11.5, fontWeight: '700' },
  hp: { color: COLORS.text, fontWeight: '800', fontSize: 13 },
});
export default HostLeagueScreen;
