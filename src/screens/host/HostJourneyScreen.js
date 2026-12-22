import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { useIsFocused } from '@react-navigation/native';
import { Button, PopCard, Pressy, ProgressBar, useInsets } from '../../components/ui';
import { Text } from '../../components/ThemedText';
import { COLORS } from '../../theme/COLORS';
import { useUser } from '../../context/UserContext';
import { isApprovedHost } from '../../models/userModel';
import { useSessionGuard } from '../../hooks/useSessionGuard';
import { useActionLock } from '../../hooks/useActionLock';
import { hostJourneyService } from '../../services/hostJourneyService';

const MEDAL = { bronze: '🥉', silver: '🥈', gold: '🥇' };
const RANK_ICON = { Rising: '🌱', Star: '🌟', Diamond: '💎', Icon: '👑' };
const DAY_LETTER = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const fmt = (n) => Number(n || 0).toLocaleString('en-US');
const GREEN = '#3DDC97';

// A cubic road from one stop to the next; points along it place the small pegs.
const bezier = (a, b, h, t) => {
  const c1 = { x: a.x, y: a.y - h / 2 }, c2 = { x: b.x, y: b.y + h / 2 }, u = 1 - t;
  return { x: u * u * u * a.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * b.x,
    y: u * u * u * a.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * b.y };
};

// Builds the one road: levels are the big pegs; this week's medals, the next streak
// milestone and "you" sit on the stretch to the next level.
export const buildRoad = (journey, width, segment = 150) => {
  const L = journey.level, levels = [L - 1, L, L + 1, L + 2].filter((n) => n >= 1 && n <= journey.road.length);
  const height = segment * (levels.length - 1) + 60;
  const stops = levels.map((level, i) => ({ level, x: i % 2 ? width * 0.78 : width * 0.22, y: height - 30 - i * segment }));
  const d = stops.slice(1).reduce((acc, b, i) => { const a = stops[i]; return `${acc} C ${a.x} ${a.y - segment / 2}, ${b.x} ${b.y + segment / 2}, ${b.x} ${b.y}`; }, `M ${stops[0].x} ${stops[0].y}`);
  const cur = stops.findIndex((s) => s.level === L), next = stops[cur + 1];
  const span = journey.nextAt ? journey.nextAt - journey.levelStartsAt : 1;
  const you = next ? Math.max(0.08, Math.min(0.92, (journey.hp - journey.levelStartsAt) / span)) : 0;
  const small = [];
  if (next) {
    journey.week.medals.forEach((m, i) => small.push({ key: m.id, icon: MEDAL[m.id], done: m.reached, t: 0.22 + i * 0.2 }));
    if (journey.streak.next) small.push({ key: 'streak', icon: '🔥', done: false, t: 0.86, label: `Day ${journey.streak.next.day} streak · ${journey.streak.next.inDays === 1 ? 'tomorrow' : `in ${journey.streak.next.inDays} days`}` });
  }
  const pegs = small.map((p) => ({ ...p, ...bezier(stops[cur], next, segment, p.t) }));
  const youPoint = next ? bezier(stops[cur], next, segment, you) : stops[cur];
  // The filled part of the road runs from the bottom to "you".
  const filled = Array.from({ length: 24 }, (_, i) => i / 23);
  let fill = `M ${stops[0].x} ${stops[0].y}`;
  for (let i = 0; i < cur; i += 1) fill += ` C ${stops[i].x} ${stops[i].y - segment / 2}, ${stops[i + 1].x} ${stops[i + 1].y + segment / 2}, ${stops[i + 1].x} ${stops[i + 1].y}`;
  if (next) filled.forEach((f) => { const p = bezier(stops[cur], next, segment, f * you); fill += ` L ${p.x} ${p.y}`; });
  return { height, stops, d, fill, pegs, you: youPoint };
};

const Peg = ({ x, y, size, done, now, next, children, label }) => <View accessibilityLabel={label} style={[styles.peg, {
  left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: size / 2,
  backgroundColor: now ? COLORS.primary : done ? GREEN : COLORS.surface,
  borderWidth: now ? 3 : done ? 0 : 2, borderColor: now ? '#FFFFFF' : next ? COLORS.secondary : COLORS.border,
  borderStyle: !done && !now ? 'dashed' : 'solid' }]}>{children}</View>;

const Road = ({ journey, width }) => {
  const road = buildRoad(journey, width);
  return <View style={{ height: road.height, width }}>
    <Svg width={width} height={road.height} style={StyleSheet.absoluteFill}>
      <Defs><LinearGradient id="road" x1="0" y1="1" x2="0" y2="0"><Stop offset="0" stopColor={COLORS.primary} /><Stop offset="1" stopColor={COLORS.secondary} /></LinearGradient></Defs>
      <Path d={road.d} stroke={COLORS.border} strokeWidth={10} fill="none" strokeLinecap="round" />
      <Path d={road.fill} stroke="url(#road)" strokeWidth={10} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
    {road.stops.map((s) => {
      const reached = s.level <= journey.level, info = journey.road[s.level - 1], left = s.x > width / 2;
      return <React.Fragment key={s.level}>
        <Peg x={s.x} y={s.y} size={s.level === journey.level + 1 ? 52 : 46} done={reached} next={s.level === journey.level + 1} label={`Level ${s.level}`}>
          <Text style={[styles.pegNumber, !reached && { color: COLORS.secondary }]}>{s.level}</Text>
        </Peg>
        <View style={[styles.stopLabel, left ? { right: width - s.x + 34, alignItems: 'flex-end' } : { left: s.x + 34 }, { top: s.y - 18 }]}>
          <Text style={styles.stopTitle}>{RANK_ICON[info.rank]} Level {s.level}{s.level === journey.level ? ' · now' : ''}</Text>
          <Text numberOfLines={2} style={styles.stopPerk}>{info.perk}</Text>
        </View>
      </React.Fragment>;
    })}
    {road.pegs.map((p) => <Peg key={p.key} x={p.x} y={p.y} size={28} done={p.done} next={!p.done} label={p.label || `${p.key} medal`}><Text style={{ fontSize: 13 }}>{p.icon}</Text></Peg>)}
    {road.pegs.filter((p) => p.label).map((p) => <Text key={`${p.key}-label`} style={[styles.pegLabel, { top: p.y - 8 }, p.x > width / 2 ? { right: width - p.x + 20 } : { left: p.x + 20 }]}>{p.label}</Text>)}
    {journey.nextLevel && <Peg x={road.you.x} y={road.you.y} size={36} now label="You are here"><Text style={styles.you}>YOU</Text></Peg>}
  </View>;
};

export const LevelUpCard = ({ levelUp, rank, onClose, onRate }) => <PopCard visible={Boolean(levelUp)} onClose={onClose} style={styles.levelUp}>
  <Text style={styles.levelUpKicker}>LEVEL UP</Text>
  <View style={styles.levelUpBadge}><Text style={{ fontSize: 54 }}>{RANK_ICON[rank] || '⭐'}</Text></View>
  <Text style={styles.levelUpTitle}>Level {levelUp?.to}</Text>
  <Text style={styles.levelUpRank}>{rank} rank</Text>
  <View style={{ alignSelf: 'stretch', gap: 6, marginVertical: 16 }}>{(levelUp?.perks || []).map((perk) => <Text key={perk} style={styles.levelUpPerk}>✅ {perk}</Text>)}</View>
  <Button title="Set my call rate" onPress={onRate} style={{ alignSelf: 'stretch' }} />
  <Button variant="ghost" title="Nice!" onPress={onClose} style={{ alignSelf: 'stretch', marginTop: 6 }} />
</PopCard>;

const RateSetter = ({ rate, onSave, busy }) => {
  const [value, setValue] = useState(rate.current ?? rate.min);
  useEffect(() => setValue(rate.current ?? rate.min), [rate.current]);
  const outside = value < rate.min || value > rate.max;
  const step = (delta) => setValue((v) => Math.min(rate.max, Math.max(rate.min, (outside ? rate.min : v) + delta)));
  return <View style={styles.card}>
    <Text style={styles.cardTitle}>Your call rate</Text>
    <Text style={styles.muted}>Your rank lets you charge from {fmt(rate.min)} to {fmt(rate.max)} Credits a minute. Higher levels raise the top.</Text>
    <View style={styles.rateRow}>
      <Pressy accessibilityLabel="Lower rate" disabled={value <= rate.min} onPress={() => step(-rate.step * 5)} style={styles.rateButton}><Text style={styles.rateButtonText}>−</Text></Pressy>
      <View style={{ alignItems: 'center', flex: 1 }}><Text style={styles.rateValue}>{fmt(value)}</Text><Text style={styles.muted}>Credits a minute</Text></View>
      <Pressy accessibilityLabel="Raise rate" disabled={value >= rate.max} onPress={() => step(rate.step * 5)} style={styles.rateButton}><Text style={styles.rateButtonText}>+</Text></Pressy>
    </View>
    {outside && <Text style={[styles.muted, { color: COLORS.warningText }]}>Your current rate was set before levels. Pick one inside your range to change it.</Text>}
    <Button title={value === rate.current ? 'Saved' : 'Save rate'} disabled={busy || value === rate.current || outside} loading={busy} onPress={() => onSave(value)} style={{ marginTop: 10 }} />
  </View>;
};

const HostJourneyScreen = ({ navigation }) => {
  const { user } = useUser(), focused = useIsFocused(), current = useSessionGuard('', focused), runAction = useActionLock(current);
  const insets = useInsets(), { width } = useWindowDimensions();
  const [journey, setJourney] = useState(null), [error, setError] = useState(false), [retry, setRetry] = useState(0), [saving, setSaving] = useState(false);
  const [scroll, setScroll] = useState(null), [rateY, setRateY] = useState(0);
  const host = isApprovedHost(user);
  useEffect(() => {
    if (!host || !focused) return undefined;
    let active = true; setError(false);
    hostJourneyService.get().then((value) => { if (active && current()) setJourney(value); }).catch(() => { if (active && current()) setError(true); });
    return () => { active = false; };
  }, [host, focused, retry, current]);
  if (!host) return null;
  const closeLevelUp = () => { setJourney((j) => (j ? { ...j, levelUp: null } : j)); hostJourneyService.acknowledgeLevelUp().catch(() => {}); };
  const saveRate = (rate) => runAction('rate', async () => {
    setSaving(true);
    try { await hostJourneyService.setCallRate(rate); if (current()) setJourney((j) => ({ ...j, rate: { ...j.rate, current: rate } })); }
    catch (e) { if (current()) Alert.alert('Rate not saved', e?.message || 'Please try again.'); }
    finally { if (current()) setSaving(false); }
  });
  const header = <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
    <Pressy accessibilityLabel="Back" onPress={() => navigation.goBack()}><Text style={styles.headerTitle}>‹ Journey</Text></Pressy>
    {journey && <Text style={styles.flamePill}>🔥 {journey.streak.count} {journey.streak.count === 1 ? 'day' : 'days'}</Text>}
  </View>;
  if (!journey) return <View style={styles.screen}>{header}<View style={styles.center}>
    {error ? <><Text style={styles.muted}>Your goals could not load.</Text><Button variant="ghost" title="Try again" onPress={() => setRetry((n) => n + 1)} style={{ marginTop: 12 }} /></> : <ActivityIndicator color={COLORS.primary} />}
  </View></View>;
  const roadWidth = width - 32;
  return <View style={styles.screen}>
    {header}
    <ScrollView ref={setScroll} contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32 }}>
      <View style={styles.card}>
        <View style={styles.between}><Text style={styles.cardTitle}>Streak this week</Text>
          <Text style={styles.muted}>{journey.streak.next ? `Day ${journey.streak.next.day} → +${journey.streak.next.hp} HP` : `Best ${journey.streak.best} days`}</Text></View>
        <View style={[styles.between, { marginTop: 10 }]}>{journey.streak.days.map((d, i) => {
          const isToday = i === journey.streak.days.length - 1;
          return <View key={d.dateKey} style={{ alignItems: 'center', gap: 3 }}>
            <View style={[styles.dayPeg, d.active ? { backgroundColor: GREEN } : isToday ? styles.dayNext : null]}><Text style={{ fontSize: 14 }}>{d.active ? '🔥' : isToday ? '·' : ''}</Text></View>
            <Text style={styles.dayLetter}>{DAY_LETTER[new Date(`${d.dateKey}T00:00:00Z`).getUTCDay()]}</Text>
          </View>;
        })}</View>
        {!journey.streak.todayCounted && <Text style={[styles.muted, { marginTop: 8, color: COLORS.primary }]}>{journey.streak.rule} to count today.</Text>}
      </View>

      <Road journey={journey} width={roadWidth} />

      <View style={[styles.card, styles.levelCard]}>
        <View style={styles.between}><Text style={styles.cardTitle}>{RANK_ICON[journey.rank.name]} {journey.rank.name} · Level {journey.level}</Text><Text style={styles.gold}>{fmt(journey.hp)} HP</Text></View>
        {journey.nextLevel ? <>
          <ProgressBar value={(journey.hp - journey.levelStartsAt) / Math.max(1, journey.nextAt - journey.levelStartsAt)} style={{ marginTop: 10 }} height={8} />
          <Text style={[styles.muted, { marginTop: 6 }]}><Text style={styles.gold}>{fmt(journey.hpToNext)} HP</Text> to Level {journey.nextLevel}: {journey.road[journey.nextLevel - 1].perk}</Text>
        </> : <Text style={styles.muted}>Top level reached.</Text>}
        <Text style={[styles.muted, { marginTop: 6 }]}>HP come from paid minutes and gifts (1 HP per 1,000 Credits), time online, five-star ratings and the goals below.</Text>
      </View>

      <View style={styles.card}>
        <View style={styles.between}><Text style={styles.cardTitle}>Today {journey.today.done} / {journey.today.total}</Text><Text style={styles.muted}>Resets at midnight GMT</Text></View>
        {journey.today.tasks.map((t) => <View key={t.id} style={styles.task}>
          <View style={[styles.check, t.done && styles.checkOn]}><Text style={styles.checkText}>{t.done ? '✓' : ''}</Text></View>
          <Text style={styles.taskTitle}>{t.title}</Text>
          {!t.done && <Text style={styles.chip}>{t.unit === 'minutes' ? `${t.progress}/${t.target} min` : `${t.progress}/${t.target}`}</Text>}
          <Text style={styles.gold}>+{t.hp} HP</Text>
        </View>)}
      </View>

      <View style={styles.card}>
        <View style={styles.between}><Text style={styles.cardTitle}>This week · paid call minutes</Text><Text style={styles.gold}>{journey.week.paidMinutes} min</Text></View>
        <ProgressBar value={Math.min(1, journey.week.paidMinutes / journey.week.medals[journey.week.medals.length - 1].minutes)} style={{ marginTop: 10 }} height={8} />
        <View style={[styles.between, { marginTop: 8 }]}>{journey.week.medals.map((m) => <Text key={m.id} style={[styles.muted, m.reached && { color: GREEN, fontWeight: '800' }]}>{MEDAL[m.id]} {m.minutes} min · +{m.hp} HP{m.reached ? ' ✓' : ''}</Text>)}</View>
      </View>

      {journey.firstWeek && <View style={styles.card}>
        <View style={styles.between}><Text style={styles.cardTitle}>Your first week</Text><Text style={styles.muted}>Day {journey.firstWeek.dayNumber} of 7</Text></View>
        {journey.firstWeek.steps.map((s) => <View key={s.id} style={styles.task}>
          <View style={[styles.check, s.done && styles.checkOn]}><Text style={styles.checkText}>{s.done ? '✓' : ''}</Text></View>
          <Text style={styles.taskTitle}>{s.title}</Text>
          <Text style={styles.gold}>{s.reachLevel ? `Level ${s.reachLevel}` : `+${s.hp} HP`}</Text>
        </View>)}
      </View>}

      <View onLayout={(e) => setRateY(e.nativeEvent.layout.y)}><RateSetter rate={journey.rate} busy={saving} onSave={saveRate} /></View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>All levels</Text>
        {journey.road.map((step) => <View key={step.level} style={[styles.task, !step.reached && { opacity: 0.55 }]}>
          <Text style={[styles.levelNumber, step.level === journey.level && { color: COLORS.primary }]}>{step.level}</Text>
          <View style={{ flex: 1 }}><Text style={styles.taskTitle}>{RANK_ICON[step.rank]} {step.perk}</Text></View>
          <Text style={styles.muted}>{fmt(step.at)} HP</Text>
        </View>)}
      </View>
    </ScrollView>
    <LevelUpCard levelUp={journey.levelUp} rank={journey.rank.name} onClose={closeLevelUp} onRate={() => { closeLevelUp(); scroll?.scrollTo({ y: rateY, animated: true }); }} />
  </View>;
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8 },
  headerTitle: { color: COLORS.text, fontSize: 22, fontWeight: '800' },
  flamePill: { color: COLORS.secondary, backgroundColor: COLORS.secondarySoft, fontWeight: '800', fontSize: 13, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, overflow: 'hidden' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: COLORS.surface, borderRadius: 18, padding: 14, marginBottom: 12 },
  levelCard: { marginTop: 4 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  cardTitle: { color: COLORS.text, fontWeight: '800', fontSize: 15 },
  muted: { color: COLORS.textSecondary, fontSize: 12.5, lineHeight: 17 },
  gold: { color: COLORS.secondary, fontWeight: '800', fontSize: 12.5 },
  dayPeg: { width: 32, height: 32, borderRadius: 16, backgroundColor: COLORS.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  dayNext: { backgroundColor: COLORS.surface, borderWidth: 2, borderStyle: 'dashed', borderColor: COLORS.secondary },
  dayLetter: { color: COLORS.textSecondary, fontSize: 11 },
  peg: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  pegNumber: { color: COLORS.background, fontWeight: '900', fontSize: 17 },
  you: { color: '#FFFFFF', fontWeight: '900', fontSize: 10 },
  stopLabel: { position: 'absolute', maxWidth: 150 },
  stopTitle: { color: COLORS.text, fontWeight: '800', fontSize: 12 },
  stopPerk: { color: COLORS.textSecondary, fontSize: 11, lineHeight: 15 },
  pegLabel: { position: 'absolute', color: COLORS.secondary, fontSize: 11, fontWeight: '700' },
  task: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: COLORS.divider },
  check: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: GREEN, borderColor: GREEN }, checkText: { color: COLORS.background, fontWeight: '900', fontSize: 12 },
  taskTitle: { color: COLORS.text, fontSize: 13.5, flex: 1 },
  chip: { color: COLORS.textSecondary, backgroundColor: COLORS.surfaceAlt, fontSize: 11, fontWeight: '800', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2, overflow: 'hidden' },
  levelNumber: { color: COLORS.text, fontWeight: '900', width: 22, textAlign: 'center' },
  rateRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  rateButton: { width: 48, height: 48, borderRadius: 24, backgroundColor: COLORS.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  rateButtonText: { color: COLORS.text, fontSize: 24, fontWeight: '800' },
  rateValue: { color: COLORS.text, fontSize: 28, fontWeight: '900' },
  levelUp: { alignItems: 'center', backgroundColor: COLORS.surface, padding: 22, borderRadius: 24 },
  levelUpKicker: { color: COLORS.secondary, letterSpacing: 3, fontWeight: '800', fontSize: 13 },
  levelUpBadge: { width: 110, height: 110, borderRadius: 55, backgroundColor: COLORS.primarySoft, borderWidth: 3, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', marginVertical: 16 },
  levelUpTitle: { color: COLORS.text, fontSize: 28, fontWeight: '900' }, levelUpRank: { color: COLORS.primary, fontWeight: '800', fontSize: 16 },
  levelUpPerk: { color: COLORS.text, fontSize: 14 },
});
export default HostJourneyScreen;
