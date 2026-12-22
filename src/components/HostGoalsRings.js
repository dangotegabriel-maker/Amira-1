import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Text } from './ThemedText';
import { Pressy } from './ui';
import { COLORS } from '../theme/COLORS';

export const RING_COLORS = ['#FF4D7A', '#FFB547', '#3DDC97'];
// Online time, answered calls and replies, the three things hosts do every day.
export const ringsFor = (journey) => {
  const task = (id) => journey?.today?.tasks?.find((t) => t.id === id);
  return [task('online2h'), task('answer3'), task('reply10')].map((t) => (t ? Math.min(1, t.progress / Math.max(1, t.target)) : 0));
};

export const Rings = ({ values, size = 84, stroke = 8 }) => {
  const c = size / 2;
  return <Svg width={size} height={size}>
    {values.map((value, i) => {
      const r = c - stroke / 2 - i * (stroke + 3), len = 2 * Math.PI * r;
      return <React.Fragment key={i}>
        <Circle cx={c} cy={c} r={r} stroke={RING_COLORS[i]} strokeOpacity={0.22} strokeWidth={stroke} fill="none" />
        <Circle cx={c} cy={c} r={r} stroke={RING_COLORS[i]} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={`${len} ${len}`} strokeDashoffset={len * (1 - value)} rotation={-90} origin={`${c}, ${c}`} />
      </React.Fragment>;
    })}
  </Svg>;
};

const hours = (minutes) => (minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`);

// The rings card on Connect. Tapping it opens the Journey screen.
const HostGoalsRings = ({ journey, error, onPress, onRetry }) => {
  if (error) return <Pressy onPress={onRetry} style={styles.card}><Text style={styles.muted}>Goals unavailable. Tap to retry.</Text></Pressy>;
  if (!journey) return null;
  const tasks = Object.fromEntries((journey.today?.tasks || []).map((t) => [t.id, t]));
  const gold = journey.week?.medals?.find((m) => !m.reached);
  const rows = [
    ['Online', `${hours(tasks.online2h?.progress || 0)} / 2h`],
    ['Calls', `${tasks.answer3?.progress || 0} / 3`],
    ['Replies', `${tasks.reply10?.progress || 0} / 10`],
  ];
  return <Pressy accessibilityRole="button" accessibilityLabel="Open your goals" onPress={onPress} style={styles.card}>
    <View style={styles.head}><Text style={styles.title}>Today's goals</Text><Text style={styles.open}>{journey.today?.done || 0}/{journey.today?.total || 5} tasks · Open ›</Text></View>
    <View style={styles.body}>
      <Rings values={ringsFor(journey)} size={72} stroke={7} />
      <View style={{ flex: 1, gap: 3 }}>{rows.map(([label, value], i) => <View key={label} style={styles.row}>
        <View style={[styles.dot, { backgroundColor: RING_COLORS[i] }]} /><Text style={styles.rowText}>{label} <Text style={styles.bold}>{value}</Text></Text>
      </View>)}</View>
    </View>
    <View style={styles.chips}>
      <Text style={[styles.chip, styles.flame]}>🔥 {journey.streak?.count || 0} {journey.streak?.count === 1 ? 'day' : 'days'}</Text>
      <Text style={styles.chip}>{gold ? `${journey.week.paidMinutes} min · ${gold.id} at ${gold.minutes}` : `🥇 ${journey.week?.paidMinutes || 0} min`}</Text>
      <Text style={[styles.chip, styles.level]}>Lv {journey.level}{journey.nextLevel ? ` · ${journey.hpToNext.toLocaleString('en-US')} HP to ${journey.nextLevel}` : ''}</Text>
    </View>
  </Pressy>;
};

const styles = StyleSheet.create({
  card: { marginTop: 10, padding: 12, borderRadius: 16, backgroundColor: 'rgba(13,12,15,.78)', borderWidth: 1, borderColor: 'rgba(255,255,255,.08)' },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  title: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 }, open: { color: COLORS.secondary, fontWeight: '800', fontSize: 12 },
  body: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 }, dot: { width: 8, height: 8, borderRadius: 4 },
  rowText: { color: 'rgba(255,255,255,.85)', fontSize: 13 }, bold: { color: '#FFFFFF', fontWeight: '800' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,.08)' },
  chip: { color: COLORS.text, fontSize: 11.5, fontWeight: '800', backgroundColor: COLORS.surfaceAlt, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, overflow: 'hidden' },
  flame: { color: COLORS.secondary, backgroundColor: COLORS.secondarySoft }, level: { color: '#FFFFFF', backgroundColor: COLORS.primary },
  muted: { color: COLORS.textSecondary, fontSize: 13 },
});
export default HostGoalsRings;
