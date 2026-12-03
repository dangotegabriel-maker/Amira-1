import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from './ThemedText';
import { Clock, Zap } from 'lucide-react-native';
import { COLORS } from '../theme/COLORS';
import { Gradient } from './ui';
import { countdownParts, useCountdown } from '../hooks/useCountdown';

// Countdown strip for a running flash sale. Hides itself when the sale ends.
const FlashSaleBanner = ({ sale, style }) => {
  const ms = useCountdown(sale?.endsAtMs);
  if (!sale || ms <= 0) return null;
  const [h, m, s] = countdownParts(ms);
  return <Gradient colors={[COLORS.primary, COLORS.secondary]} radius={16} style={[styles.box, style]} accessibilityLabel={`Flash sale, plus ${sale.bonusPercent} percent bonus Credits, ends in ${h} hours ${m} minutes`}>
    <View style={styles.row}><View style={styles.badge}><Zap color="#FFFFFF" size={12} fill="#FFFFFF" /><Text style={styles.badgeText}>FLASH SALE</Text></View></View>
    <Text style={styles.title}>+{sale.bonusPercent}% bonus Credits on your next top-up</Text>
    <Text style={styles.sub}>Up to {Number(sale.maxBonusCredits).toLocaleString()} extra Credits, added right after you pay.</Text>
    <View style={[styles.timer, { marginTop: 10 }]}><Clock color="#FFFFFF" size={13} /><Text style={styles.timerText}>Ends in </Text>{[h, m, s].map((part, i) => <React.Fragment key={i}>{i > 0 && <Text style={styles.timerText}>:</Text>}<Text style={styles.cell}>{part}</Text></React.Fragment>)}</View>
  </Gradient>;
};

const styles = StyleSheet.create({
  box: { padding: 16 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,.22)', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  badgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  timer: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  timerText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  cell: { color: '#FFFFFF', fontSize: 12, fontWeight: '800', backgroundColor: 'rgba(0,0,0,.25)', paddingHorizontal: 5, paddingVertical: 2, borderRadius: 5, overflow: 'hidden' },
  title: { color: '#FFFFFF', fontSize: 20, fontWeight: '800', marginTop: 10, lineHeight: 25 },
  sub: { color: 'rgba(255,255,255,.88)', fontSize: 12.5, marginTop: 3 },
});
export default FlashSaleBanner;
