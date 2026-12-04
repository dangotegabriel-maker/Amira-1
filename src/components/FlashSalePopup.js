import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from './ThemedText';
import { Coins, X } from 'lucide-react-native';
import { COLORS } from '../theme/COLORS';
import FlashSaleBanner from './FlashSaleBanner';
import { Button, PopCard, Pressy } from './ui';
import { formatPrice } from '../utils/formatPrice';

const bonusFor = (credits, sale) => Math.max(0, Math.min(sale.maxBonusCredits, Math.floor(credits * sale.bonusPercent / 100)));

// Pop-up for a running flash sale. Tapping a package opens Recharge, where the purchase happens.
const FlashSalePopup = ({ visible, sale, packages = [], onClose, onTopUp }) => {
  if (!sale) return null;
  const picks = packages.filter((p) => p.credits > 0).slice(1, 4);
  return <PopCard visible={visible} onClose={onClose} style={styles.card}>
      <Pressy style={styles.close} onPress={onClose} accessibilityLabel="Close flash sale"><X color="#FFFFFF" size={18} /></Pressy>
      <FlashSaleBanner sale={sale} style={styles.banner} />
      <View style={styles.list}>{picks.map((item, i) => {
        const extra = bonusFor(item.credits, sale);
        return <Pressy key={item.id} accessibilityLabel={`${item.credits} Credits plus ${extra} bonus for ${formatPrice(item.amountMinor, item.currency)}`} style={[styles.row, i === 1 && styles.best]} onPress={() => onTopUp(item)}>
          {i === 1 && <Text style={styles.bestTag}>Popular</Text>}
          <View style={styles.credits}><Coins color={COLORS.secondary} size={18} /><Text style={styles.amount}>{item.credits.toLocaleString()}</Text>{extra > 0 && <Text style={styles.extra}>+{extra.toLocaleString()}</Text>}</View>
          <Text style={styles.price}>{formatPrice(item.amountMinor, item.currency)}</Text>
        </Pressy>;
      })}</View>
      <Button style={styles.cta} onPress={() => onTopUp(null)} title="Top up now" />
      <Text style={styles.secure}>Mobile money or card · Secured by Paystack</Text>
  </PopCard>;
};

const styles = StyleSheet.create({
  card: { borderRadius: 26, backgroundColor: COLORS.background, paddingBottom: 16 },
  banner: { borderRadius: 0, paddingTop: 22, paddingBottom: 18 },
  close: { position: 'absolute', right: 12, top: 12, zIndex: 2, width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(0,0,0,.25)', alignItems: 'center', justifyContent: 'center' },
  list: { padding: 14, paddingTop: 16, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 13, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface },
  best: { borderWidth: 2, borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  bestTag: { position: 'absolute', top: -9, left: 12, color: '#FFFFFF', fontSize: 10, fontWeight: '900', backgroundColor: COLORS.primary, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: 'hidden' },
  credits: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  amount: { color: COLORS.text, fontSize: 17, fontWeight: '800' },
  extra: { color: '#16A34A', fontSize: 12, fontWeight: '800' },
  price: { color: COLORS.text, fontWeight: '800' },
  cta: { marginHorizontal: 14 },
  secure: { color: COLORS.textSecondary, fontSize: 12, textAlign: 'center', marginTop: 8 },
});
export default FlashSalePopup;
