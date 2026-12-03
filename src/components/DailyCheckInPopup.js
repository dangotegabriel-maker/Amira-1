import React from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from './ThemedText';
import { CalendarCheck, Check, Gift, X } from 'lucide-react-native';
import { COLORS } from '../theme/COLORS';
import { rewardShort } from '../utils/rewardText';

// Daily sign-in pop-up. The server decides the day and the reward; this only shows the schedule.
const DailyCheckInPopup = ({ visible, dashboard, claiming, onClaim, onClose }) => {
  if (!dashboard) return null;
  const schedule = Array.isArray(dashboard.schedule) ? dashboard.schedule : [];
  const next = Number(dashboard.nextDay) || 1;
  return <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
    <Pressable style={styles.dim} onPress={onClose} accessibilityLabel="Close daily sign-in" />
    <View style={styles.card}>
      <TouchableOpacity style={styles.close} onPress={onClose} accessibilityLabel="Close"><X color={COLORS.text} size={18} /></TouchableOpacity>
      <CalendarCheck color={COLORS.primary} size={30} style={{ alignSelf: 'center' }} />
      <Text style={styles.title}>Daily sign-in</Text>
      <Text style={styles.sub}>Come back {schedule.length || 7} days in a row for free rewards</Text>
      <View style={styles.grid}>{schedule.map((reward, i) => {
        const day = i + 1, done = day < next, now = day === next;
        return <View key={i} style={[styles.day, done && styles.done, now && styles.now]}>
          <Text style={styles.dayText}>Day {day}</Text>
          <View style={[styles.icon, done && styles.iconDone]}>{done ? <Check color="#FFFFFF" size={15} strokeWidth={3} /> : <Gift color={COLORS.secondary} size={16} />}</View>
          <Text numberOfLines={1} style={styles.reward}>{rewardShort(reward)}</Text>
        </View>;
      })}</View>
      <TouchableOpacity disabled={claiming} style={styles.cta} onPress={onClaim} accessibilityLabel="Claim today's reward">{claiming ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.ctaText}>Claim day {next}</Text>}</TouchableOpacity>
      <Text style={styles.note}>Missing a day starts the week again.</Text>
    </View>
  </Modal>;
};

const styles = StyleSheet.create({
  dim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,.65)' },
  card: { position: 'absolute', left: 22, right: 22, top: '20%', borderRadius: 26, backgroundColor: COLORS.surface, padding: 18, paddingTop: 22 },
  close: { position: 'absolute', right: 12, top: 12, width: 30, height: 30, borderRadius: 15, backgroundColor: COLORS.surfaceAlt, alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  title: { color: COLORS.text, fontSize: 22, fontWeight: '900', textAlign: 'center', marginTop: 4 },
  sub: { color: COLORS.textSecondary, textAlign: 'center', marginTop: 2, marginBottom: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 14 },
  day: { width: '23.5%', alignItems: 'center', paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surfaceAlt },
  done: { opacity: 0.6 }, now: { borderWidth: 2, borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  dayText: { color: COLORS.textSecondary, fontSize: 10.5 },
  icon: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginVertical: 4 },
  iconDone: { backgroundColor: COLORS.online },
  reward: { color: COLORS.text, fontSize: 11, fontWeight: '800', paddingHorizontal: 2 },
  cta: { height: 52, borderRadius: 16, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
  ctaText: { color: '#FFFFFF', fontWeight: '900', fontSize: 16 },
  note: { color: COLORS.textSecondary, fontSize: 12, textAlign: 'center', marginTop: 8 },
});
export default DailyCheckInPopup;
