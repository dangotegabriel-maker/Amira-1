import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { useIsFocused } from '@react-navigation/native';
import { Button, PopCard, Pressy, ProgressBar, Row, useInsets } from '../../components/ui';
import { Text } from '../../components/ThemedText';
import { COLORS } from '../../theme/COLORS';
import { useUser } from '../../context/UserContext';
import { isConsumer } from '../../models/userModel';
import { useSessionGuard } from '../../hooks/useSessionGuard';
import { useActionLock } from '../../hooks/useActionLock';
import { memberJourneyService } from '../../services/memberJourneyService';
import { levelService } from '../../services/levelService';
import { rewardDescription } from '../../utils/rewardText';
import { giftsWaiting } from '../../components/MemberGoalsCard';
import { buildRoad } from '../host/HostJourneyScreen';
import { RemindersCard } from '../host/HostJourneyExtras';
import { MEMBER_REMINDER_TYPES } from '../../services/pushService';
import { ListChecks, Sparkles } from 'lucide-react-native';
const { STARTER_GIFTS } = require('../../../shared/giftCatalog');

const MEDAL = { bronze: '🥉', silver: '🥈', gold: '🥇' };
const DAY_LETTER = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const GREEN = '#3DDC97';
const fmt = (n) => Number(n || 0).toLocaleString('en-US');
const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;
const giftsAt = (level) => STARTER_GIFTS.filter((g) => (g.minLevel || 0) === level && !g.minBond && !g.vipOnly);

// What reaching a level gives: its gift, and the gifts it lets you send.
export const levelPerk = (step) => {
  const unlocks = giftsAt(step.level);
  if (step.level === 0) return 'Where everyone starts';
  return [step.reward && rewardDescription(step.reward), unlocks.length && `send ${unlocks.slice(0, 2).map((g) => g.name).join(', ')}${unlocks.length > 2 ? ` +${unlocks.length - 2}` : ''}`].filter(Boolean).join(' · ') || 'A new level badge';
};
// Member Levels start at 0 and the shared road starts at 1, so it is drawn one step up.
export const memberRoad = (journey, width) => buildRoad({ ...journey, level: journey.level + 1, hp: journey.xp }, width);

const Peg = ({ x, y, size, done, now, next, children, label }) => <View accessibilityLabel={label} style={[styles.peg, {
  left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: size / 2,
  backgroundColor: now ? COLORS.primary : done ? GREEN : COLORS.surface,
  borderWidth: now ? 3 : done ? 0 : 2, borderColor: now ? '#FFFFFF' : next ? COLORS.secondary : COLORS.border,
  borderStyle: !done && !now ? 'dashed' : 'solid' }]}>{children}</View>;

const Road = ({ journey, width }) => {
  const road = memberRoad(journey, width);
  return <View style={{ height: road.height, width, marginBottom: 12 }}>
    <Svg width={width} height={road.height} style={StyleSheet.absoluteFill}>
      <Defs><LinearGradient id="memberRoad" x1="0" y1="1" x2="0" y2="0"><Stop offset="0" stopColor={COLORS.primary} /><Stop offset="1" stopColor={COLORS.secondary} /></LinearGradient></Defs>
      <Path d={road.d} stroke={COLORS.border} strokeWidth={10} fill="none" strokeLinecap="round" />
      <Path d={road.fill} stroke="url(#memberRoad)" strokeWidth={10} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
    {road.stops.map((s) => {
      const step = journey.road[s.level - 1], level = step.level, right = s.x > width / 2, next = level === journey.level + 1;
      return <React.Fragment key={level}>
        <Peg x={s.x} y={s.y} size={next ? 52 : 46} done={step.reached} next={next} label={`Level ${level}`}>
          <Text style={[styles.pegNumber, !step.reached && { color: COLORS.secondary }]}>{level}</Text>
        </Peg>
        <View style={[styles.stopLabel, right ? { right: width - s.x + 34, alignItems: 'flex-end' } : { left: s.x + 34 }, { top: s.y - 18 }]}>
          <Text style={styles.stopTitle}>Level {level}{level === journey.level ? ' · now' : ''}</Text>
          <Text numberOfLines={1} style={styles.stopPerk}>{step.reward ? rewardDescription(step.reward) : levelPerk(step)}</Text>
        </View>
      </React.Fragment>;
    })}
    {road.pegs.map((p) => <Peg key={p.key} x={p.x} y={p.y} size={28} done={p.done} next={!p.done} label={p.label || `${p.key} medal`}><Text style={{ fontSize: 13 }}>{p.icon}</Text></Peg>)}
    {road.pegs.filter((p) => p.label).map((p) => <Text key={`${p.key}-label`} style={[styles.pegLabel, { top: p.y - 8 }, p.x > width / 2 ? { right: width - p.x + 20 } : { left: p.x + 20 }]}>{p.label}</Text>)}
    {journey.nextLevel ? <Peg x={road.you.x} y={road.you.y} size={36} now label="You are here"><Text style={styles.you}>YOU</Text></Peg> : null}
  </View>;
};

const Check = ({ on }) => <View style={[styles.check, on && styles.checkOn]}><Text style={styles.checkText}>{on ? '✓' : ''}</Text></View>;

const MemberJourneyScreen = ({ navigation }) => {
  const { user } = useUser(), focused = useIsFocused(), current = useSessionGuard('', focused), runAction = useActionLock(current);
  const insets = useInsets(), { width } = useWindowDimensions();
  const [journey, setJourney] = useState(null), [error, setError] = useState(false), [retry, setRetry] = useState(0);
  const [opening, setOpening] = useState(''), [opened, setOpened] = useState(null);
  const member = isConsumer(user);
  useEffect(() => { setOpening(''); }, [current]);
  useEffect(() => {
    if (!member || !focused) return undefined;
    let active = true; setError(false);
    memberJourneyService.get().then((value) => { if (active && current()) setJourney(value); }).catch(() => { if (active && current()) setError(true); });
    return () => { active = false; };
  }, [member, focused, retry, current]);
  if (!member) return null;

  const refresh = async () => { try { const next = await memberJourneyService.get(); if (current()) setJourney(next); } catch (_) { /* the opened gift is already removed below */ } };
  const open = (key, title, claim, remove) => runAction('claim', async () => {
    if (!current() || opening) return;
    setOpening(key);
    try {
      const result = await claim(); if (!current()) return;
      setJourney((j) => (j ? remove(j) : j)); setOpened({ title, reward: result.reward });
      await refresh();
    } catch (failure) { if (current()) Alert.alert('Could not open this gift', failure?.message || 'Please try again.'); }
    finally { if (current()) setOpening(''); }
  });
  const openGift = (gift) => open(gift.id, gift.title, () => memberJourneyService.claimGift(gift.id), (j) => ({ ...j, gifts: j.gifts.filter((g) => g.id !== gift.id) }));
  const openLevel = (item) => open(`level${item.level}`, `Level ${item.level}`, () => levelService.claim(item.level), (j) => ({ ...j, levelRewards: j.levelRewards.filter((r) => r.level !== item.level) }));
  const closeLevelUp = () => { setJourney((j) => (j ? { ...j, levelUp: null } : j)); memberJourneyService.acknowledgeLevelUp().catch(() => {}); };

  const header = <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
    <Pressy accessibilityLabel="Back" onPress={() => navigation.goBack()}><Text style={styles.headerTitle}>‹ Journey</Text></Pressy>
    {journey && <Text style={styles.flamePill}>🔥 {days(journey.streak.count)}</Text>}
  </View>;
  if (!journey) return <View style={styles.screen}>{header}<View style={styles.center}>
    {error ? <><Text style={styles.muted}>Your Journey could not load.</Text><Button variant="ghost" title="Try again" onPress={() => setRetry((n) => n + 1)} style={{ marginTop: 12 }} /></> : <ActivityIndicator color={COLORS.primary} />}
  </View></View>;

  const { streak, today, week } = journey, gifts = [...journey.levelRewards.map((r) => ({ key: `level${r.level}`, title: `Level ${r.level} gift`, reward: r.reward, onOpen: () => openLevel(r) })),
    ...journey.gifts.map((g) => ({ key: g.id, title: g.title, reward: g.reward, onOpen: () => openGift(g) }))];
  const lastMedal = week.medals[week.medals.length - 1];
  return <View style={styles.screen}>
    {header}
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 100 }}>
      {gifts.length > 0 && <View style={[styles.card, styles.giftCard]}>
        <Text style={styles.cardTitle}>🎁 {giftsWaiting(journey)} {gifts.length === 1 ? 'gift' : 'gifts'} to open</Text>
        {gifts.map((g) => <View key={g.key} style={styles.task}>
          <View style={{ flex: 1 }}><Text style={styles.strong}>{g.title}</Text><Text style={styles.muted}>{rewardDescription(g.reward)}</Text></View>
          <Button small title="Open" accessibilityLabel={`Open ${g.title}`} loading={opening === g.key} disabled={Boolean(opening)} onPress={g.onOpen} />
        </View>)}
      </View>}

      <View style={styles.card}>
        <View style={styles.between}><Text style={styles.cardTitle}>Streak this week</Text><Text style={styles.muted}>🛡 {streak.shields} of {streak.maxShields} shields</Text></View>
        <View style={[styles.between, { marginTop: 10 }]}>{streak.days.map((d, i) => {
          const isToday = i === streak.days.length - 1;
          return <View key={d.dateKey} style={{ alignItems: 'center', gap: 3 }}>
            <View accessibilityLabel={d.state === 'shield' ? 'Covered by a shield' : undefined} style={[styles.dayPeg, d.state === 'done' ? { backgroundColor: GREEN } : d.state === 'shield' ? styles.dayShield : isToday ? styles.dayNext : null]}><Text style={{ fontSize: 14 }}>{d.state === 'done' ? '🔥' : d.state === 'shield' ? '🛡' : isToday ? '·' : ''}</Text></View>
            <Text style={styles.dayLetter}>{DAY_LETTER[new Date(`${d.dateKey}T00:00:00Z`).getUTCDay()]}</Text>
          </View>;
        })}</View>
        {streak.next && <Text style={[styles.muted, { marginTop: 10 }]}>Day {streak.next.day}: <Text style={styles.gold}>{rewardDescription(streak.next.reward)} + {fmt(streak.next.xp)} XP</Text></Text>}
        <Text style={[styles.muted, { marginTop: 4 }]}>Every {streak.shieldEveryDays} days in a row earns a shield. A shield covers a day you miss.</Text>
        {!streak.todayCounted && <Button small title="Collect today's reward" onPress={() => navigation.navigate('Rewards')} style={{ marginTop: 10 }} />}
      </View>

      <Road journey={journey} width={width - 32} />

      <View style={styles.card}>
        <View style={styles.between}><Text style={styles.cardTitle}>Level {journey.level}</Text><Text style={styles.gold}>{fmt(journey.xp)} XP</Text></View>
        {journey.nextLevel ? <>
          <ProgressBar value={(journey.xp - journey.levelStartsAt) / Math.max(1, journey.nextAt - journey.levelStartsAt)} style={{ marginTop: 10 }} height={8} />
          <Text style={[styles.muted, { marginTop: 6 }]}><Text style={styles.gold}>{fmt(journey.xpToNext)} XP</Text> to Level {journey.nextLevel}: {levelPerk(journey.road[journey.nextLevel])}</Text>
        </> : <Text style={styles.muted}>Top level reached.</Text>}
        <Text style={[styles.muted, { marginTop: 6 }]}>XP comes from the goals below. Credits you buy count too, 1 XP each. Your level never drops when you take a break.</Text>
      </View>

      <View style={styles.card}>
        <View style={styles.between}><Text style={styles.cardTitle}>Today {today.done} / {today.total}</Text><Text style={styles.muted}>Resets at midnight GMT</Text></View>
        {today.tasks.map((t) => <View key={t.id} style={styles.task}>
          <Check on={t.done} /><Text style={styles.taskTitle}>{t.title}</Text>
          {!t.done && t.target > 1 && <Text style={styles.chip}>{t.progress}/{t.target}{t.unit === 'minutes' ? ' min' : ''}</Text>}
          <Text style={styles.gold}>+{t.xp} XP</Text>
        </View>)}
        <View style={styles.chests}>{today.chests.map((c) => <View key={c.id} style={[styles.chest, c.reached && styles.chestOn]}>
          <Text style={{ fontSize: 22 }}>{c.reached ? '🎉' : '🎁'}</Text>
          <Text style={styles.strong}>{c.reached ? 'Earned' : `${c.goals} goals`}</Text>
          <Text style={[styles.muted, { textAlign: 'center' }]}>{rewardDescription(c.reward)}</Text>
        </View>)}</View>
      </View>

      <View style={styles.card}>
        <View style={styles.between}><Text style={styles.cardTitle}>This week · goals finished</Text><Text style={styles.gold}>{week.goals}</Text></View>
        <ProgressBar value={Math.min(1, week.goals / lastMedal.goals)} style={{ marginTop: 10, marginBottom: 4 }} height={8} />
        {week.medals.map((m) => <View key={m.id} style={styles.task}>
          <Text style={{ fontSize: 18 }}>{MEDAL[m.id]}</Text>
          <View style={{ flex: 1 }}><Text style={[styles.strong, m.reached && { color: GREEN }]}>{m.goals} goals{m.reached ? ' ✓' : ''}</Text><Text style={styles.muted}>{rewardDescription(m.reward)}</Text></View>
          <Text style={styles.gold}>+{fmt(m.xp)} XP</Text>
        </View>)}
      </View>

      {journey.firstWeek && <View style={styles.card}>
        <View style={styles.between}><Text style={styles.cardTitle}>Your first week</Text><Text style={styles.muted}>Day {journey.firstWeek.dayNumber} of 7</Text></View>
        {journey.firstWeek.steps.map((s) => <View key={s.id} style={styles.task}><Check on={s.done} /><Text style={styles.taskTitle}>{s.title}</Text><Text style={styles.gold}>+{s.xp} XP</Text></View>)}
        <Text style={[styles.muted, { marginTop: 10 }]}>Finish all {journey.firstWeek.steps.length}: <Text style={styles.gold}>{rewardDescription(journey.firstWeek.reward)}</Text></Text>
      </View>}

      <RemindersCard types={MEMBER_REMINDER_TYPES} />
      <Row icon={Sparkles} title="All levels" sub="What each level gives you" onPress={() => navigation.navigate('MyLevel')} />
      <Row icon={ListChecks} title="Daily check-in" sub="Your Chat Passes and Quick Matches" onPress={() => navigation.navigate('Rewards')} />
    </ScrollView>

    <PopCard visible={Boolean(journey.levelUp) && !opened} onClose={closeLevelUp} style={styles.pop}>
      <Text style={styles.kicker}>LEVEL UP</Text>
      <View style={styles.badge}><Text style={styles.badgeText}>{journey.levelUp?.to}</Text></View>
      <Text style={styles.popTitle}>Level {journey.levelUp?.to}</Text>
      {journey.levelUp && <Text style={[styles.muted, { textAlign: 'center', marginVertical: 12, fontSize: 14 }]}>{levelPerk(journey.road[journey.levelUp.to])}</Text>}
      <Button title={journey.levelRewards.length ? 'See my gifts' : 'Nice!'} onPress={closeLevelUp} style={{ alignSelf: 'stretch' }} />
    </PopCard>
    <PopCard visible={Boolean(opened)} onClose={() => setOpened(null)} style={styles.pop}>
      <Text style={{ fontSize: 54 }}>🎁</Text>
      <Text style={styles.kicker}>{String(opened?.title || '').toUpperCase()}</Text>
      <Text style={[styles.popTitle, { fontSize: 22, textAlign: 'center', marginVertical: 12 }]}>{rewardDescription(opened?.reward || {})}</Text>
      <Button title="Nice!" onPress={() => setOpened(null)} style={{ alignSelf: 'stretch' }} />
    </PopCard>
  </View>;
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8 },
  headerTitle: { color: COLORS.text, fontSize: 22, fontWeight: '800' },
  flamePill: { color: COLORS.secondary, backgroundColor: COLORS.secondarySoft, fontWeight: '800', fontSize: 13, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, overflow: 'hidden' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: COLORS.surface, borderRadius: 18, padding: 14, marginBottom: 12 },
  giftCard: { borderWidth: 1, borderColor: COLORS.secondary, backgroundColor: COLORS.secondarySoft },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  cardTitle: { color: COLORS.text, fontWeight: '800', fontSize: 15 }, strong: { color: COLORS.text, fontWeight: '700', fontSize: 13.5 },
  muted: { color: COLORS.textSecondary, fontSize: 12.5, lineHeight: 17 }, gold: { color: COLORS.secondary, fontWeight: '800', fontSize: 12.5 },
  dayPeg: { width: 32, height: 32, borderRadius: 16, backgroundColor: COLORS.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  dayNext: { backgroundColor: COLORS.surface, borderWidth: 2, borderStyle: 'dashed', borderColor: COLORS.secondary },
  dayShield: { backgroundColor: COLORS.surfaceAlt, borderWidth: 2, borderColor: GREEN },
  dayLetter: { color: COLORS.textSecondary, fontSize: 11 },
  peg: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  pegNumber: { color: COLORS.background, fontWeight: '900', fontSize: 17 }, you: { color: '#FFFFFF', fontWeight: '900', fontSize: 10 },
  stopLabel: { position: 'absolute', maxWidth: 200 }, stopTitle: { color: COLORS.text, fontWeight: '800', fontSize: 12 }, stopPerk: { color: COLORS.textSecondary, fontSize: 11, lineHeight: 15 },
  pegLabel: { position: 'absolute', color: COLORS.secondary, fontSize: 11, fontWeight: '700' },
  task: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: COLORS.divider },
  taskTitle: { color: COLORS.text, fontSize: 13.5, flex: 1 },
  check: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: GREEN, borderColor: GREEN }, checkText: { color: COLORS.background, fontWeight: '900', fontSize: 12 },
  chip: { color: COLORS.textSecondary, backgroundColor: COLORS.surfaceAlt, fontSize: 11, fontWeight: '800', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2, overflow: 'hidden' },
  chests: { flexDirection: 'row', gap: 10, marginTop: 12 },
  chest: { flex: 1, alignItems: 'center', gap: 2, padding: 12, borderRadius: 14, backgroundColor: COLORS.surfaceAlt, borderWidth: 1.5, borderColor: 'transparent' }, chestOn: { borderColor: GREEN },
  pop: { alignItems: 'center', backgroundColor: COLORS.surface, padding: 22, borderRadius: 24 },
  kicker: { color: COLORS.secondary, letterSpacing: 2, fontWeight: '800', fontSize: 13, marginTop: 4 },
  badge: { width: 110, height: 110, borderRadius: 55, backgroundColor: COLORS.primarySoft, borderWidth: 3, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', marginVertical: 16 },
  badgeText: { color: '#FFFFFF', fontWeight: '900', fontSize: 48 }, popTitle: { color: COLORS.text, fontSize: 28, fontWeight: '900' },
});
export default MemberJourneyScreen;
