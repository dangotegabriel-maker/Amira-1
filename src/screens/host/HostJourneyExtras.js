import React, { useEffect, useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { Button, PopCard, Pressy, ProgressBar } from '../../components/ui';
import { Text } from '../../components/ThemedText';
import { COLORS } from '../../theme/COLORS';
import { hostJourneyService } from '../../services/hostJourneyService';
import { HOST_REMINDER_TYPES, pushService } from '../../services/pushService';

// Host Journey Phase 2 cards: perks, chests, weekly challenges, league, trophies, reminders.
const GREEN = '#3DDC97';
const fmt = (n) => Number(n || 0).toLocaleString('en-US');
const minutesLeft = (until, now = Date.now()) => Math.max(0, Math.ceil((until - now) / 60000));
const timeLeft = (until) => { const m = minutesLeft(until); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };
const CHEST = { daily: { icon: '🎁', title: 'Daily chest', need: '3 tasks' }, big: { icon: '🧰', title: 'Big chest', need: 'all 5 tasks' }, bonus: { icon: '💝', title: 'Bonus chest', need: 'streaks and trophies' } };
const PRIZE_TEXT = { credits: (p) => `${fmt(p.min)}–${fmt(p.max)} bonus Credits`, spotlight: (p) => `${p.minutes} min Spotlight`, shield: () => 'Streak shield', doubleHp: (p) => `Double HP for ${p.minutes} min` };
const prizeResult = (r) => (r.prize === 'credits' ? `+${fmt(r.credits)} bonus Credits` : r.prize === 'spotlight' ? `${r.minutes} minutes of Spotlight` : r.prize === 'shield' ? 'A streak shield' : `Double HP for ${r.minutes} minutes`);
const PRIZE_ICON = { credits: '🪙', spotlight: '✨', shield: '🛡️', doubleHp: '⚡' };

export const PerksBar = ({ journey }) => {
  const p = journey.perks || {}, items = [];
  if (p.spotlightUntilMs) items.push({ key: 's', text: `✨ Spotlight · ${timeLeft(p.spotlightUntilMs)}` });
  if (p.doubleHpUntilMs) items.push({ key: 'd', text: `⚡ Double HP · ${timeLeft(p.doubleHpUntilMs)}` });
  if (p.crownUntilMs) items.push({ key: 'c', text: '👑 League crown' });
  items.push({ key: 'sh', text: `🛡️ ${journey.shields || 0} ${journey.shields === 1 ? 'shield' : 'shields'}` });
  return <View style={styles.perks}>{items.map((i) => <Text key={i.key} style={styles.perkPill}>{i.text}</Text>)}</View>;
};

export const ChestCard = ({ journey, onOpened }) => {
  const [busy, setBusy] = useState(null), [result, setResult] = useState(null), [odds, setOdds] = useState(null), [error, setError] = useState('');
  const chests = journey.chests;
  if (!chests) return null;
  const open = async (kind) => {
    setBusy(kind); setError('');
    try { const out = await hostJourneyService.openChest(kind); setResult({ kind, ...out.result }); onOpened?.(); }
    catch (e) { setError(e?.message || 'The chest could not open. Try again.'); }
    finally { setBusy(null); }
  };
  const doneTasks = journey.today.done;
  return <View style={styles.card}>
    <View style={styles.between}><Text style={styles.cardTitle}>Chests</Text>
      <Pressy accessibilityRole="button" accessibilityLabel="See chest odds" onPress={() => setOdds(chests.odds)}><Text style={styles.link}>Odds</Text></Pressy></View>
    {['daily', 'big'].map((kind) => {
      const ready = chests.available.includes(kind), opened = !ready && doneTasks >= (kind === 'daily' ? 3 : journey.today.total);
      return <View key={kind} style={styles.row}>
        <Text style={styles.chestIcon}>{CHEST[kind].icon}</Text>
        <View style={{ flex: 1 }}><Text style={styles.rowTitle}>{CHEST[kind].title}</Text>
          <Text style={styles.muted}>{opened ? 'Opened today. Back tomorrow.' : ready ? 'Ready to open!' : `Finish ${CHEST[kind].need} today (${doneTasks}/${kind === 'daily' ? 3 : journey.today.total})`}</Text></View>
        {ready && <Button title={busy === kind ? '…' : 'Open'} disabled={Boolean(busy)} onPress={() => open(kind)} style={styles.smallButton} />}
      </View>;
    })}
    {chests.bonus > 0 && <View style={styles.row}>
      <Text style={styles.chestIcon}>{CHEST.bonus.icon}</Text>
      <View style={{ flex: 1 }}><Text style={styles.rowTitle}>Bonus chest{chests.bonus > 1 ? ` ×${chests.bonus}` : ''}</Text><Text style={styles.muted}>From your streak or a weekly trophy</Text></View>
      <Button title={busy === 'bonus' ? '…' : 'Open'} disabled={Boolean(busy)} onPress={() => open('bonus')} style={styles.smallButton} />
    </View>}
    {error ? <Text style={[styles.muted, { color: COLORS.primary, marginTop: 6 }]}>{error}</Text> : null}
    <PopCard visible={Boolean(result)} onClose={() => setResult(null)} style={styles.pop}>
      {result && <>
        <Text style={styles.kicker}>{CHEST[result.kind].title.toUpperCase()}</Text>
        <Text style={styles.bigIcon}>{PRIZE_ICON[result.prize]}</Text>
        <Text style={styles.popTitle}>{prizeResult(result)}</Text>
        <Text style={[styles.muted, { textAlign: 'center', marginTop: 6 }]}>{result.prize === 'credits' ? 'Added to your Earnings.' : result.fallback ? "This month's cash pool is used up, so you got Spotlight instead." : result.prize === 'spotlight' ? 'You show first in For You while it lasts.' : result.prize === 'shield' ? 'It saves your streak if you miss a day.' : 'Everything you earn counts twice.'}</Text>
        <Button title="Nice!" onPress={() => setResult(null)} style={{ alignSelf: 'stretch', marginTop: 14 }} />
      </>}
    </PopCard>
    <PopCard visible={Boolean(odds)} onClose={() => setOdds(null)} style={styles.pop}>
      {odds && <>
        <Text style={styles.popTitle}>Chest odds</Text>
        {Object.entries(odds).map(([kind, table]) => <View key={kind} style={{ alignSelf: 'stretch', marginTop: 10 }}>
          <Text style={styles.rowTitle}>{CHEST[kind].icon} {CHEST[kind].title}</Text>
          {table.map((p) => <View key={p.prize} style={styles.between}><Text style={styles.muted}>{PRIZE_TEXT[p.prize](p)}</Text><Text style={styles.gold}>{p.chance}%</Text></View>)}
        </View>)}
        <Text style={[styles.muted, { marginTop: 10 }]}>Chests pay up to {fmt(chests.dailyCreditsCap)} Credits a day. If the monthly cash pool runs out, a Credits prize becomes 30 minutes of Spotlight.</Text>
        <Button variant="ghost" title="Close" onPress={() => setOdds(null)} style={{ alignSelf: 'stretch', marginTop: 10 }} />
      </>}
    </PopCard>
  </View>;
};

const Steps = ({ value, steps, unit, reward }) => <View style={[styles.between, { marginTop: 6 }]}>
  {steps.map((s) => <Text key={s.id} style={[styles.muted, s.reached && styles.reached]}>{fmt(s[unit])} → {reward(s)}{s.reached ? ' ✓' : ''}</Text>)}
</View>;

export const WeeklyChallengesCard = ({ journey }) => {
  const c = journey.challenges;
  if (!c) return null;
  const bonus = c.bonus, rating = c.rating;
  return <View style={styles.card}>
    <View style={styles.between}><Text style={styles.cardTitle}>Weekly bonus</Text><Text style={styles.gold}>{bonus.percent}% · {fmt(bonus.credits)} Credits</Text></View>
    <Text style={[styles.muted, { marginTop: 4 }]}>Paid Monday on top of your call earnings: bronze 2%, silver 4%, gold 6%, +1% from Level 8, +1% for a {rating.target}+ rating.</Text>
    <View style={styles.row}>
      <Text style={styles.chestIcon}>⭐</Text>
      <View style={{ flex: 1 }}><Text style={styles.rowTitle}>Rating this week</Text>
        <Text style={styles.muted}>{rating.count >= rating.minCount ? `${rating.average} from ${rating.count} ratings` : `${rating.count}/${rating.minCount} ratings so far`}</Text></View>
      <Text style={[styles.muted, bonus.ratingOk && styles.reached]}>{bonus.ratingOk ? '+1% ✓' : `${rating.target}+ → +1%`}</Text>
    </View>
    <View style={{ marginTop: 10 }}>
      <View style={styles.between}><Text style={styles.rowTitle}>🎁 Gifts from different members</Text><Text style={styles.gold}>{c.gifts.members}</Text></View>
      <ProgressBar value={Math.min(1, c.gifts.members / c.gifts.steps[c.gifts.steps.length - 1].members)} style={{ marginTop: 6 }} height={6} />
      <Steps steps={c.gifts.steps} unit="members" reward={(s) => `${s.spotlightMinutes / 60} h Spotlight`} />
    </View>
    <View style={{ marginTop: 12 }}>
      <View style={styles.between}><Text style={styles.rowTitle}>💗 New followers</Text><Text style={styles.gold}>{c.fans.followers}</Text></View>
      <ProgressBar value={Math.min(1, c.fans.followers / c.fans.steps[c.fans.steps.length - 1].followers)} style={{ marginTop: 6 }} height={6} />
      <Steps steps={c.fans.steps} unit="followers" reward={(s) => `+${s.hp} HP`} />
    </View>
    <Text style={[styles.muted, { marginTop: 10 }]}>🏆 Weekly Trophy: bronze minutes, 5 gifting members, 10 new followers and a {rating.target}+ rating. It gives a bonus chest.</Text>
    {journey.lastWeek && <Text style={[styles.muted, { marginTop: 8 }]}>Last week: {journey.lastWeek.bonusPercent}% bonus, {fmt(journey.lastWeek.bonusCredits)} Credits{journey.lastWeek.trophy ? ' and a Trophy 🏆' : ''}.</Text>}
  </View>;
};

export const LeagueCard = ({ onOpen }) => <Pressy accessibilityRole="button" accessibilityLabel="Open weekly league" onPress={onOpen} style={[styles.card, styles.between]}>
  <View style={{ flex: 1 }}><Text style={styles.cardTitle}>🏅 Weekly league</Text>
    <Text style={styles.muted}>Hosts of your rank in your country, ranked by HP this week. Top 3 win bonus Credits and a crown.</Text></View>
  <Text style={styles.link}>View ›</Text>
</Pressy>;

const STEP_ICON = { calls: '📞', minutes: '⏱️', earned: '🪙', trophies: '🏆', streak: '🔥', fans: '💗' };
export const AchievementsCard = ({ achievements }) => {
  if (!achievements?.length) return null;
  return <View style={styles.card}>
    <Text style={styles.cardTitle}>Trophy wall</Text>
    <View style={styles.wall}>{achievements.map((a) => <View key={a.id} style={[styles.badge, !a.reached && { opacity: 0.5 }]}>
      <Text style={styles.badgeIcon}>{STEP_ICON[a.id] || '🏅'}</Text>
      <Text style={styles.badgeStars}>{'★'.repeat(a.reached)}{'☆'.repeat(a.steps.length - a.reached)}</Text>
      <Text style={styles.badgeTitle} numberOfLines={2}>{a.title}</Text>
      <Text style={styles.muted}>{fmt(a.value)}{a.next ? ` / ${fmt(a.next)}` : ''}</Text>
    </View>)}</View>
  </View>;
};

export const RemindersCard = ({ types = HOST_REMINDER_TYPES }) => {
  const [prefs, setPrefs] = useState(null);
  useEffect(() => { let on = true; pushService.preferences().then((p) => on && setPrefs(p)).catch(() => {}); return () => { on = false; }; }, []);
  if (!prefs) return null;
  const toggle = (type, value) => {
    setPrefs((p) => ({ ...p, muted: { ...p.muted, [type]: !value } }));
    pushService.setMuted(type, !value).catch(() => setPrefs((p) => ({ ...p, muted: { ...p.muted, [type]: value } })));
  };
  return <View style={styles.card}>
    <Text style={styles.cardTitle}>Reminders</Text>
    <Text style={styles.muted}>{prefs.hasToken ? 'At most 2 a day, never at night.' : 'Turn on notifications for Amira in your phone settings to get these.'}</Text>
    {types.map((r) => <View key={r.type} style={styles.row}>
      <Text style={[styles.rowTitle, { flex: 1 }]}>{r.label}</Text>
      <Switch accessibilityLabel={r.label} value={!prefs.muted?.[r.type]} onValueChange={(v) => toggle(r.type, v)} trackColor={{ true: COLORS.primary }} />
    </View>)}
  </View>;
};

const styles = StyleSheet.create({
  card: { backgroundColor: COLORS.surface, borderRadius: 18, padding: 14, marginBottom: 12 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: COLORS.divider },
  cardTitle: { color: COLORS.text, fontWeight: '800', fontSize: 15 },
  rowTitle: { color: COLORS.text, fontSize: 13.5, fontWeight: '700' },
  muted: { color: COLORS.textSecondary, fontSize: 12.5, lineHeight: 17 },
  gold: { color: COLORS.secondary, fontWeight: '800', fontSize: 12.5 },
  link: { color: COLORS.primary, fontWeight: '800', fontSize: 13 },
  reached: { color: GREEN, fontWeight: '800' },
  chestIcon: { fontSize: 26 },
  smallButton: { paddingHorizontal: 16, minHeight: 36 },
  perks: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  perkPill: { color: COLORS.text, backgroundColor: COLORS.surface, fontWeight: '700', fontSize: 12, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, overflow: 'hidden' },
  pop: { alignItems: 'center', backgroundColor: COLORS.surface, padding: 22, borderRadius: 24 },
  kicker: { color: COLORS.secondary, letterSpacing: 3, fontWeight: '800', fontSize: 12 },
  bigIcon: { fontSize: 64, marginVertical: 12 },
  popTitle: { color: COLORS.text, fontSize: 20, fontWeight: '900', textAlign: 'center' },
  wall: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  badge: { width: '31%', backgroundColor: COLORS.surfaceAlt, borderRadius: 14, padding: 10, alignItems: 'center' },
  badgeIcon: { fontSize: 24 }, badgeStars: { color: COLORS.secondary, fontSize: 11, marginTop: 2 },
  badgeTitle: { color: COLORS.text, fontSize: 11.5, fontWeight: '700', textAlign: 'center', marginTop: 2 },
});
