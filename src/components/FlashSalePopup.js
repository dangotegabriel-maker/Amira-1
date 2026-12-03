import React from 'react';
import { Modal, Pressable, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from './ThemedText';
import { Coins, X } from 'lucide-react-native';
import { COLORS } from '../theme/COLORS';
import FlashSaleBanner from './FlashSaleBanner';
import { formatPrice } from '../utils/formatPrice';

const bonusFor = (credits, sale) => Math.max(0, Math.min(sale.maxBonusCredits, Math.floor(credits * sale.bonusPercent / 100)));

// Pop-up for a running flash sale. Tapping a package opens Recharge, where the purchase happens.
const FlashSalePopup = ({ visible, sale, packages = [], onClose, onTopUp }) => {
  if (!sale) return null;
  const picks = packages.filter((p) => p.credits > 0).slice(1, 4);
  return <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
    <Pressable style={styles.dim} onPress={onClose} accessibilityLabel="Close flash sale" />
    <View style={styles.card}>
      <TouchableOpacity style={styles.close} onPress={onClose} accessibilityLabel="Close"><X color="#FFFFFF" size={18} /></TouchableOpacity>
      <FlashSaleBanner sale={sale} style={styles.banner} />
      <View style={styles.list}>{picks.map((item, i) => {
        const extra = bonusFor(item.credits, sale);
        return <TouchableOpacity key={item.id} accessibilityLabel={`${item.credits} Credits plus ${extra} bonus for ${formatPrice(item.amountMinor, item.currency)}`} style={[styles.row, i === 1 && styles.best]} onPress={() => onTopUp(item)}>
          {i === 1 && <Text style={styles.bestTag}>Popular</Text>}
          <View style={styles.credits}><Coins color={COLORS.secondary} size={18} /><Text style={styles.amount}>{item.credits.toLocaleString()}</Text>{extra > 0 && <Text style={styles.extra}>+{extra.toLocaleString()}</Text>}</View>
          <Text style={styles.price}>{formatPrice(item.amountMinor, item.currency)}</Text>
        </TouchableOpacity>;
      })}</View>
      <TouchableOpacity style={styles.cta} onPress={() => onTopUp(null)} accessibilityLabel="Top up now"><Text style={styles.ctaText}>Top up now</Text></TouchableOpacity>
      <Text style={styles.secure}>Mobile money or card · Secured by Paystack</Text>
    </View>
  </Modal>;
};

const styles = StyleSheet.create({
  dim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,.65)' },
  card: { position: 'absolute', left: 22, right: 22, top: '18%', borderRadius: 26, backgroundColor: COLORS.surface, overflow: 'hidden', paddingBottom: 16 },
  banner: { borderRadius: 0, paddingTop: 20, paddingBottom: 18 },
  close: { position: 'absolute', right: 12, top: 12, zIndex: 2, width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(0,0,0,.25)', alignItems: 'center', justifyContent: 'center' },
  list: { padding: 14, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 13, borderRadius: 14, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surfaceAlt },
  best: { borderWidth: 2, borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  bestTag: { position: 'absolute', top: -9, left: 12, color: '#FFFFFF', fontSize: 10, fontWeight: '900', backgroundColor: COLORS.primary, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: 'hidden' },
  credits: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  amount: { color: COLORS.text, fontSize: 18, fontWeight: '900' },
  extra: { color: COLORS.onlineText, fontSize: 12, fontWeight: '900' },
  price: { color: COLORS.text, fontWeight: '900' },
  cta: { marginHorizontal: 14, height: 52, borderRadius: 16, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
  ctaText: { color: '#FFFFFF', fontWeight: '900', fontSize: 16 },
  secure: { color: COLORS.textSecondary, fontSize: 12, textAlign: 'center', marginTop: 8 },
});
export default FlashSalePopup;
