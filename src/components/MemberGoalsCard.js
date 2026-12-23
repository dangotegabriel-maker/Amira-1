import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from './ThemedText';
import { Pressy } from './ui';
import { RING_COLORS, Rings } from './HostGoalsRings';
import { COLORS } from '../theme/COLORS';

const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;
export const giftsWaiting = (journey) => (journey?.gifts?.length || 0) + (journey?.levelRewards?.length || 0);
// Today's goals, the streak and the week: the three things that move a member forward.
export const memberRings = (journey) => {
  const next = journey.streak.next, medal = journey.week.medals.find((m) => !m.reached);
  return [journey.today.done / journey.today.total, next ? journey.streak.count / next.day : 1, medal ? journey.week.goals / medal.goals : 1].map((v) => Math.min(1, v));
};

// The goals card on Me. Tapping it opens Journey.
const MemberGoalsCard = ({ journey, error, onPress, onRetry }) => {
  if (error) return <Pressy onPress={onRetry} style={styles.card}><Text style={styles.muted}>Goals unavailable. Tap to retry.</Text></Pressy>;
  if (!journey) return null;
  const waiting = giftsWaiting(journey), { today, streak, week } = journey, medal = week.medals.find((m) => !m.reached);
  const rows = [
    ['Goals today', `${today.done} / ${today.total}`],
    ['Streak', streak.next ? `${streak.count} / ${days(streak.next.day)}` : days(streak.count)],
    ['This week', medal ? `${week.goals} / ${medal.goals} goals` : `${week.goals} goals`],
  ];
  return <Pressy accessibilityRole="button" accessibilityLabel="Open your Journey" onPress={onPress} style={styles.card}>
    <View style={styles.head}><Text style={styles.title}>Your Journey</Text><Text style={styles.open}>Open ›</Text></View>
    <View style={styles.body}>
      <Rings values={memberRings(journey)} size={72} stroke={7} />
      <View style={{ flex: 1, gap: 3 }}>{rows.map(([label, value], i) => <View key={label} style={styles.row}>
        <View style={[styles.dot, { backgroundColor: RING_COLORS[i] }]} /><Text style={styles.rowText}>{label} <Text style={styles.bold}>{value}</Text></Text>
      </View>)}</View>
    </View>
    <View style={styles.chips}>
      {waiting > 0 && <Text style={[styles.chip, styles.gift]}>🎁 {waiting} to open</Text>}
      <Text style={[styles.chip, styles.level]}>Level {journey.level}{journey.nextLevel ? ` · ${journey.xpToNext.toLocaleString('en-US')} XP to ${journey.nextLevel}` : ''}</Text>
    </View>
  </Pressy>;
};

// The small streak pill on the feed. The dot means a gift is waiting.
export const JourneyPill = ({ journey, onPress }) => {
  if (!journey) return null;
  const waiting = giftsWaiting(journey);
  return <Pressy scaleTo={0.92} accessibilityRole="button" onPress={onPress} style={styles.pill}
    accessibilityLabel={`Journey, ${days(journey.streak.count)} streak, ${journey.today.done} of ${journey.today.total} goals${waiting ? `, ${waiting} ${waiting === 1 ? 'gift' : 'gifts'} to open` : ''}`}>
    <Text style={styles.pillText}>🔥 {journey.streak.count}</Text>
    <Text style={styles.pillGoals}>{journey.today.done}/{journey.today.total}</Text>
    {waiting > 0 && <View style={styles.pillDot} />}
  </Pressy>;
};

const styles = StyleSheet.create({
  card: { marginTop: 12, padding: 14, borderRadius: 16, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  title: { color: COLORS.text, fontWeight: '800', fontSize: 15 }, open: { color: COLORS.secondary, fontWeight: '800', fontSize: 12.5 },
  body: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 7 }, dot: { width: 8, height: 8, borderRadius: 4 },
  rowText: { color: COLORS.textSecondary, fontSize: 13 }, bold: { color: COLORS.text, fontWeight: '800' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  chip: { fontSize: 11.5, fontWeight: '800', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, overflow: 'hidden' },
  gift: { color: COLORS.secondary, backgroundColor: COLORS.secondarySoft }, level: { color: '#FFFFFF', backgroundColor: COLORS.primary },
  muted: { color: COLORS.textSecondary, fontSize: 13 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 38, paddingHorizontal: 11, borderRadius: 14, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  pillText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 }, pillGoals: { color: COLORS.textSecondary, fontWeight: '700', fontSize: 12.5 },
  pillDot: { position: 'absolute', top: -3, right: -3, width: 11, height: 11, borderRadius: 6, backgroundColor: COLORS.primary, borderWidth: 2, borderColor: COLORS.background },
});
export default MemberGoalsCard;
