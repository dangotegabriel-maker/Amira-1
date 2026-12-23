import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from './ThemedText';
import { CalendarCheck, Check, Coins, X } from 'lucide-react-native';
import { Button, FadeIn, PopCard, Pressy } from './ui';
import { COLORS } from '../theme/COLORS';
import { rewardShort } from '../utils/rewardText';

// Daily sign-in pop-up. The server decides the day and the reward; this only shows the schedule.
const DailyCheckInPopup = ({ visible, dashboard, claiming, onClaim, onClose }) => {
  if (!dashboard) return null;
  const schedule = Array.isArray(dashboard.schedule) ? dashboard.schedule : [];
  const next = Number(dashboard.nextDay) || 1;
  return <PopCard visible={visible} onClose={onClose} style={styles.card}>
      <Pressy style={styles.close} onPress={onClose} accessibilityLabel="Close daily sign-in"><X color={COLORS.text} size={18} /></Pressy>
      <CalendarCheck color={COLORS.primary} size={30} style={{ alignSelf: 'center' }} />
      <Text style={styles.title}>Daily sign-in</Text>
      <Text style={styles.sub}>Come back {schedule.length || 7} days in a row for free rewards</Text>
      <View style={styles.grid}>{schedule.map((reward, i) => {
        const day = i + 1, done = day < next, now = day === next;
        return <FadeIn key={i} index={i} style={[styles.day, done && styles.done, now && styles.now]}>
          <Text style={styles.dayText}>Day {day}</Text>
          <View style={[styles.icon, done && styles.iconDone]}>{done ? <Check color="#FFFFFF" size={15} strokeWidth={3} /> : <Coins color={COLORS.secondary} size={18} />}</View>
          <Text numberOfLines={1} style={styles.reward}>{rewardShort(reward)}</Text>
        </FadeIn>;
      })}</View>
      <Button loading={claiming} onPress={onClaim} accessibilityLabel="Claim today's reward" title={schedule[next - 1] ? `Claim ${rewardShort(schedule[next - 1])}` : `Claim day ${next}`} />
      <Text style={styles.note}>Day {next} of {schedule.length || 7} {dashboard.streak?.shields > 0 ? `· 🛡 ${dashboard.streak.shields} ${dashboard.streak.shields === 1 ? 'shield' : 'shields'} for missed days` : '· resets if you miss a day'}</Text>
  </PopCard>;
};

const styles = StyleSheet.create({
  card: { borderRadius: 26, backgroundColor: COLORS.background, padding: 16, paddingTop: 22 },
  close: { position: 'absolute', right: 0, top: -10, width: 30, height: 30, borderRadius: 15, backgroundColor: COLORS.surfaceAlt, alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  title: { color: COLORS.text, fontSize: 21, fontWeight: '800', textAlign: 'center', marginTop: 6 },
  sub: { color: COLORS.textSecondary, textAlign: 'center', marginTop: 2, marginBottom: 14, fontSize: 12.5 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 14 },
  day: { width: '23.4%', alignItems: 'center', paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface },
  done: { opacity: 0.6 }, now: { borderWidth: 2, borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  dayText: { color: COLORS.textSecondary, fontSize: 10.5 },
  icon: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginVertical: 4 },
  iconDone: { backgroundColor: COLORS.online },
  reward: { color: COLORS.text, fontSize: 11.5, fontWeight: '800', paddingHorizontal: 2 },
  note: { color: COLORS.textSecondary, fontSize: 12, textAlign: 'center', marginTop: 8 },
});
export default DailyCheckInPopup;
