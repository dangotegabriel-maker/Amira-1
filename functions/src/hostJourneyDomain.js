'use strict';
// Host Journey: Host Points (HP), 12 levels in 4 ranks, daily tasks, the online
// streak, weekly call-minute medals and the first-week quest. Pure functions only:
// hostJourney.js reads and writes Firestore and calls these.

const HOUR_MS = 3600000, DAY_MS = 86400000;
const LEVEL_THRESHOLDS = Object.freeze([0, 300, 800, 1600, 3000, 4800, 7500, 12000, 20000, 32000, 50000, 80000]);
const MAX_LEVEL = LEVEL_THRESHOLDS.length;
const RANKS = Object.freeze([
  Object.freeze({ id: 'RISING', name: 'Rising', fromLevel: 1, toLevel: 3, minRate: 1000, maxRate: 2500 }),
  Object.freeze({ id: 'STAR', name: 'Star', fromLevel: 4, toLevel: 6, minRate: 1500, maxRate: 5000 }),
  Object.freeze({ id: 'DIAMOND', name: 'Diamond', fromLevel: 7, toLevel: 9, minRate: 2000, maxRate: 7500 }),
  Object.freeze({ id: 'ICON', name: 'Icon', fromLevel: 10, toLevel: 12, minRate: 2500, maxRate: 10000 }),
]);
const RATE_STEP = 100;
// What each level adds. Only perks that exist in the app today are listed as live.
const LEVEL_PERKS = Object.freeze({
  1: 'Set your rate from 1,000 to 2,500 a minute', 2: 'Rising frame on your card', 3: '2 stories a day',
  4: 'Star rank: rate up to 5,000 a minute', 5: 'Premium parts in lives', 6: 'Star frame on your card',
  7: 'Diamond rank: rate up to 7,500 a minute', 8: '3 signature gifts', 9: 'Priority support',
  10: 'Icon rank: rate up to 10,000 a minute', 11: 'Icon crown on your card', 12: 'Featured in the Icon row',
});

const CREDITS_PER_HP = 1000;
const MEMBER_DAILY_HP_CAP = 200; // one member can carry a host at most 200 HP a day
const ONLINE_HP_PER_HOUR = 10, ONLINE_HP_MAX_HOURS = 6;
const FIVE_STAR_HP = 20, FIVE_STAR_DAILY_CAP = 5;
const ANSWERED_CALL_MIN_SECONDS = 60;
const MAX_ONLINE_SESSION_MS = 12 * HOUR_MS;

const DAILY_TASKS = Object.freeze([
  { id: 'online2h', title: 'Be online 2 hours', metric: 'onlineMs', target: 2 * HOUR_MS, hp: 20 },
  { id: 'answer3', title: 'Answer 3 calls', metric: 'answeredCalls', target: 3, hp: 30 },
  { id: 'reply10', title: 'Reply to 10 messages', metric: 'replies', target: 10, hp: 15 },
  { id: 'story1', title: 'Post a story', metric: 'stories', target: 1, hp: 10 },
  { id: 'fiveStar2', title: 'Get 2 five-star ratings', metric: 'fiveStars', target: 2, hp: 25 },
]);
const WEEKLY_MEDALS = Object.freeze([
  { id: 'bronze', minutes: 60, hp: 50 }, { id: 'silver', minutes: 150, hp: 100 }, { id: 'gold', minutes: 300, hp: 200 },
]);
const STREAK_MILESTONES = Object.freeze([
  { day: 3, hp: 50, label: '+50 HP' }, { day: 7, hp: 100, chest: 1, label: 'Bonus chest + flame on your card' },
  { day: 14, hp: 200, spotlightMinutes: 120, label: '2 hours Spotlight' }, { day: 30, hp: 500, credits: 20000, label: '20,000 bonus Credits + badge' },
]);
const STREAK_REPEAT_EVERY = 30, STREAK_REPEAT_CREDITS = 20000; // every 30 days after day 30
const FLAME_FROM_DAY = 7;
const MAX_SHIELDS = 3, WEEKLY_SHIELD_FROM_LEVEL = 4, MAX_SHIELDED_GAP = 3;
// Weekly challenges besides call minutes.
const GIFT_CHALLENGE = Object.freeze([{ id: 'gifts5', members: 5, spotlightMinutes: 60 }, { id: 'gifts15', members: 15, spotlightMinutes: 180 }, { id: 'gifts30', members: 30, spotlightMinutes: 360 }]);
const FAN_CHALLENGE = Object.freeze([{ id: 'fans10', followers: 10, hp: 50 }, { id: 'fans25', followers: 25, hp: 150 }, { id: 'fans50', followers: 50, hp: 400 }]);
const RATING_TARGET = 4.7, RATING_MIN_COUNT = 3;
const MEDAL_BONUS_PERCENT = Object.freeze({ bronze: 2, silver: 4, gold: 6 });
const LEVEL_BONUS_PERCENT_FROM = 8;
// Chests. Odds are shown to hosts exactly as written here.
const CHEST_ODDS = Object.freeze({
  daily: [{ prize: 'credits', min: 500, max: 2000, chance: 55 }, { prize: 'spotlight', minutes: 30, chance: 30 }, { prize: 'shield', chance: 10 }, { prize: 'doubleHp', minutes: 60, chance: 5 }],
  big: [{ prize: 'credits', min: 1000, max: 5000, chance: 60 }, { prize: 'spotlight', minutes: 60, chance: 25 }, { prize: 'shield', chance: 10 }, { prize: 'doubleHp', minutes: 60, chance: 5 }],
  bonus: [{ prize: 'credits', min: 1000, max: 5000, chance: 60 }, { prize: 'spotlight', minutes: 60, chance: 25 }, { prize: 'shield', chance: 10 }, { prize: 'doubleHp', minutes: 60, chance: 5 }],
});
const CHEST_CREDITS_DAILY_CAP = 5000;
const FALLBACK_SPOTLIGHT_MINUTES = 30;
// Leagues: hosts of the same rank in the same country, ranked by HP earned this week.
const LEAGUE_PRIZES = Object.freeze([10000, 6000, 3000]);
const LEAGUE_TOP_SPOTLIGHT = 10, LEAGUE_SPOTLIGHT_MINUTES = 60, LEAGUE_MIN_HOSTS = 5, CROWN_DAYS = 7;
// Achievements: one-time badges in steps, from lifetime counters.
const ACHIEVEMENTS = Object.freeze([
  { id: 'calls', title: 'Calls answered', metric: 'answeredCalls', steps: [10, 100, 1000, 5000] },
  { id: 'minutes', title: 'Paid minutes', metric: 'paidMinutes', steps: [100, 1000, 10000] },
  { id: 'earned', title: 'Credits earned', metric: 'incomeCredits', steps: [100000, 1000000, 10000000, 100000000] },
  { id: 'trophies', title: 'Weekly Trophies', metric: 'trophies', steps: [1, 10, 50] },
  { id: 'streak', title: 'Longest streak', metric: 'bestStreak', steps: [7, 30, 100, 365] },
  { id: 'fans', title: 'Followers gained', metric: 'followers', steps: [10, 100, 1000] },
]);
const NEAR_LEVEL_SHARE = 0.15; // nudge once when within 15% of the next level
const FIRST_WEEK_DAYS = 7;
const FIRST_WEEK_STEPS = Object.freeze([
  { id: 'profile', title: 'Add 3 photos and a bio', hp: 50 },
  { id: 'online1h', title: 'Go online for 1 hour', hp: 20 },
  { id: 'firstCall', title: 'Your first paid call', hp: 100 },
  { id: 'firstGift', title: 'Get your first gift', hp: 50 },
  { id: 'firstStory', title: 'Post your first story', hp: 30 },
  { id: 'replies10', title: 'Reply to 10 messages', hp: 30 },
  { id: 'activeDays5', title: 'Be active on 5 of the 7 days', hp: 0, reachLevel: 3 },
]);

const int = (v) => (Number.isSafeInteger(v) && v > 0 ? v : 0);
const dateKey = (ms) => new Date(ms).toISOString().slice(0, 10);
const weekKey = (ms) => { const d = new Date(ms), back = (d.getUTCDay() + 6) % 7; return dateKey(ms - back * DAY_MS); };
const previousDateKey = (key) => dateKey(Date.parse(`${key}T00:00:00Z`) - DAY_MS);

const levelFor = (hp) => { let level = 1; LEVEL_THRESHOLDS.forEach((at, i) => { if (int(hp) >= at) level = i + 1; }); return level; };
const rankFor = (level) => RANKS.find((r) => level >= r.fromLevel && level <= r.toLevel) || RANKS[0];
const rateRange = (level) => { const r = rankFor(level); return { min: r.minRate, max: r.maxRate, step: RATE_STEP }; };
const validRate = (level, rate) => { const r = rateRange(level); return Number.isSafeInteger(rate) && rate >= r.min && rate <= r.max && rate % RATE_STEP === 0; };
// A host whose rate sits outside their rank's range (set before levels existed) keeps it
// until they change it; the closest allowed rate is what the setter offers.
const clampRate = (level, rate) => { const r = rateRange(level); const n = Number.isSafeInteger(rate) ? rate : r.min; return Math.min(r.max, Math.max(r.min, Math.round(n / RATE_STEP) * RATE_STEP)); };

const emptyDay = (key) => ({ dateKey: key, onlineMs: 0, answeredCalls: 0, replies: 0, stories: 0, fiveStars: 0,
  memberCredits: {}, incomeHp: 0, onlineHp: 0, done: [], active: false, chests: [], chestCredits: 0 });
const isActiveDay = (day) => (day.onlineMs >= HOUR_MS && day.answeredCalls >= 1) || day.onlineMs >= 3 * HOUR_MS;

// Bring a stored journey up to "now": a new day or week starts fresh, and a missed
// day breaks the streak.
const normalize = (stored, nowMs) => {
  const s = stored && typeof stored === 'object' ? stored : {};
  const today = dateKey(nowMs), week = weekKey(nowMs);
  const day = s.today?.dateKey === today ? { ...emptyDay(today), ...s.today, memberCredits: { ...(s.today.memberCredits || {}) }, done: [...(s.today.done || [])], chests: [...(s.today.chests || [])] } : emptyDay(today);
  const copyWeek = (w) => ({ weekKey: w.weekKey, paidCallSeconds: int(w.paidCallSeconds), medals: [...(w.medals || [])], hp: int(w.hp),
    hostCallCredits: int(w.hostCallCredits), giftMembers: [...(w.giftMembers || [])].slice(0, 30), followers: int(w.followers),
    ratingSum: int(w.ratingSum), ratingCount: int(w.ratingCount), challenges: [...(w.challenges || [])] });
  const emptyWeek = { weekKey: week, paidCallSeconds: 0, medals: [], hp: 0, hostCallCredits: 0, giftMembers: [], followers: 0, ratingSum: 0, ratingCount: 0, challenges: [] };
  const rolled = s.week?.weekKey && s.week.weekKey !== week;
  const wk = s.week?.weekKey === week ? copyWeek(s.week) : emptyWeek;
  // The week that just ended waits in lastWeek until its bonus is settled.
  const lastWeek = rolled ? { ...copyWeek(s.week), settled: false } : s.lastWeek ? { ...s.lastWeek } : null;
  let shields = Math.min(MAX_SHIELDS, int(s.shields));
  let shieldWeek = s.shieldWeek || null;
  if (levelFor(s.hp) >= WEEKLY_SHIELD_FROM_LEVEL && shieldWeek !== week) { shields = Math.min(MAX_SHIELDS, shields + 1); shieldWeek = week; }
  // A missed day breaks the streak unless shields cover the gap.
  let last = s.streak?.lastActiveDateKey || null;
  const shieldedDays = [...(s.streak?.shieldedDays || [])].slice(-14);
  if (last && int(s.streak?.count) > 0 && last !== today && last !== previousDateKey(today)) {
    const gap = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${last}T00:00:00Z`)) / DAY_MS) - 1;
    if (gap <= MAX_SHIELDED_GAP && gap <= shields) {
      for (let i = 1; i <= gap; i += 1) shieldedDays.push(dateKey(Date.parse(`${last}T00:00:00Z`) + i * DAY_MS));
      shields -= gap; last = previousDateKey(today);
    }
  }
  const alive = last === today || last === previousDateKey(today);
  const streak = { count: alive ? int(s.streak.count) : 0, lastActiveDateKey: last, best: int(s.streak?.best), rewarded: alive ? [...(s.streak?.rewarded || [])] : [], shieldedDays };
  const lt = s.lifetime || {};
  return {
    hp: int(s.hp), startedAtMs: int(s.startedAtMs) || nowMs, today: day, week: wk, lastWeek, streak, shields, shieldWeek,
    recentActiveDays: (s.recentActiveDays || []).filter((k) => typeof k === 'string').slice(-30),
    firstWeek: { done: [...(s.firstWeek?.done || [])] }, levelSeen: int(s.levelSeen) || levelFor(s.hp),
    onlineSinceMs: int(s.onlineSinceMs) || null,
    bonusChests: int(s.bonusChests), doubleHpUntilMs: int(s.doubleHpUntilMs), spotlightUntilMs: int(s.spotlightUntilMs), crownUntilMs: int(s.crownUntilMs),
    lifetime: { answeredCalls: int(lt.answeredCalls), paidSeconds: int(lt.paidSeconds), incomeCredits: int(lt.incomeCredits), trophies: int(lt.trophies), followers: int(lt.followers) },
    nearLevelNotified: int(s.nearLevelNotified), leagueKey: typeof s.leagueKey === 'string' ? s.leagueKey : null, leagueWeek: typeof s.leagueWeek === 'string' ? s.leagueWeek : null,
  };
};
const addSpotlight = (s, minutes, nowMs) => { s.spotlightUntilMs = Math.max(s.spotlightUntilMs || 0, nowMs) + minutes * 60000; };

const inFirstWeek = (s, nowMs) => nowMs - s.startedAtMs < FIRST_WEEK_DAYS * DAY_MS;

// Apply one event and every reward it unlocks. Returns the new state and the HP gained.
const applyEvent = (stored, event, nowMs) => {
  const s = normalize(stored, nowMs), d = s.today, before = s.hp, levelBefore = levelFor(s.hp);
  const cash = [], notices = [];
  const award = (hp) => { const gained = int(hp) * (nowMs < s.doubleHpUntilMs ? 2 : 1); s.hp += gained; s.week.hp += gained; };
  const firstWeekStep = (id) => {
    if (!inFirstWeek(s, nowMs) || s.firstWeek.done.includes(id)) return;
    const step = FIRST_WEEK_STEPS.find((x) => x.id === id); s.firstWeek.done.push(id); award(step.hp);
  };
  switch (event?.type) {
    case 'income': {
      const member = typeof event.memberUid === 'string' ? event.memberUid : '';
      const credits = int(event.credits); if (!member || !credits) break;
      const was = Math.min(MEMBER_DAILY_HP_CAP, Math.floor(int(d.memberCredits[member]) / CREDITS_PER_HP));
      d.memberCredits[member] = int(d.memberCredits[member]) + credits;
      const now = Math.min(MEMBER_DAILY_HP_CAP, Math.floor(d.memberCredits[member] / CREDITS_PER_HP));
      d.incomeHp += now - was; award(now - was);
      s.lifetime.incomeCredits += credits;
      if (event.source === 'call') s.week.hostCallCredits += int(event.hostCredits);
      if (event.source === 'gift') {
        firstWeekStep('firstGift');
        if (!s.week.giftMembers.includes(member) && s.week.giftMembers.length < 30) s.week.giftMembers.push(member);
      }
      break;
    }
    case 'call': {
      const seconds = int(event.durationSeconds), paid = int(event.paidSeconds);
      if (seconds >= ANSWERED_CALL_MIN_SECONDS) { d.answeredCalls += 1; s.lifetime.answeredCalls += 1; }
      s.week.paidCallSeconds += paid; s.lifetime.paidSeconds += paid;
      if (paid > 0) firstWeekStep('firstCall');
      break;
    }
    case 'reply': d.replies = Math.min(1000, d.replies + 1); break;
    case 'story': d.stories += 1; firstWeekStep('firstStory'); break;
    case 'fiveStar': if (d.fiveStars < FIVE_STAR_DAILY_CAP) award(FIVE_STAR_HP); d.fiveStars += 1; break;
    case 'rating': {
      const r = event.rating;
      if (!Number.isInteger(r) || r < 1 || r > 5) break;
      s.week.ratingSum += r; s.week.ratingCount += 1;
      if (r === 5) { if (d.fiveStars < FIVE_STAR_DAILY_CAP) award(FIVE_STAR_HP); d.fiveStars += 1; }
      break;
    }
    case 'follower': s.week.followers += 1; s.lifetime.followers += 1; break;
    case 'online': {
      d.onlineMs += Math.min(int(event.ms), MAX_ONLINE_SESSION_MS);
      const hours = Math.min(ONLINE_HP_MAX_HOURS, Math.floor(d.onlineMs / HOUR_MS)), hp = hours * ONLINE_HP_PER_HOUR;
      if (hp > d.onlineHp) { award(hp - d.onlineHp); d.onlineHp = hp; }
      if (d.onlineMs >= HOUR_MS) firstWeekStep('online1h');
      break;
    }
    case 'profile': if (event.complete === true) firstWeekStep('profile'); break;
    default: break;
  }
  // Daily tasks pay once each when they cross their target.
  DAILY_TASKS.forEach((t) => { if (!d.done.includes(t.id) && d[t.metric] >= t.target) { d.done.push(t.id); award(t.hp); } });
  if (d.replies >= 10) firstWeekStep('replies10');
  // Weekly medals for paid call minutes.
  WEEKLY_MEDALS.forEach((m) => { if (!s.week.medals.includes(m.id) && s.week.paidCallSeconds >= m.minutes * 60) {
    s.week.medals.push(m.id); award(m.hp);
    notices.push({ type: 'host_medal', key: `${s.week.weekKey}_${m.id}`, title: `${m.id[0].toUpperCase()}${m.id.slice(1)} medal reached!`,
      body: m.id === 'gold' ? `Gold this week: +${MEDAL_BONUS_PERCENT.gold}% on your call earnings, paid Monday.` : `${WEEKLY_MEDALS[WEEKLY_MEDALS.indexOf(m) + 1].minutes - Math.floor(s.week.paidCallSeconds / 60)} more minutes for ${WEEKLY_MEDALS[WEEKLY_MEDALS.indexOf(m) + 1].id} and +${MEDAL_BONUS_PERCENT[WEEKLY_MEDALS[WEEKLY_MEDALS.indexOf(m) + 1].id]}% this week.` });
  } });
  GIFT_CHALLENGE.forEach((c) => { if (!s.week.challenges.includes(c.id) && s.week.giftMembers.length >= c.members) { s.week.challenges.push(c.id); addSpotlight(s, c.spotlightMinutes, nowMs); } });
  FAN_CHALLENGE.forEach((c) => { if (!s.week.challenges.includes(c.id) && s.week.followers >= c.followers) { s.week.challenges.push(c.id); award(c.hp); } });
  // The streak grows the first time a day becomes active.
  if (!d.active && isActiveDay(d)) {
    d.active = true;
    s.streak.count += 1; s.streak.lastActiveDateKey = d.dateKey; s.streak.best = Math.max(s.streak.best, s.streak.count);
    if (!s.recentActiveDays.includes(d.dateKey)) s.recentActiveDays = [...s.recentActiveDays, d.dateKey].slice(-30);
    STREAK_MILESTONES.forEach((m) => { if (s.streak.count >= m.day && !s.streak.rewarded.includes(m.day)) {
      s.streak.rewarded.push(m.day); award(m.hp);
      if (m.chest) s.bonusChests += m.chest;
      if (m.spotlightMinutes) addSpotlight(s, m.spotlightMinutes, nowMs);
      if (m.credits) cash.push({ credits: m.credits, reason: `streak_day_${m.day}`, key: `streak_${d.dateKey}_${m.day}` });
    } });
    if (s.streak.count > 30 && s.streak.count % STREAK_REPEAT_EVERY === 0 && !s.streak.rewarded.includes(s.streak.count)) {
      s.streak.rewarded.push(s.streak.count);
      cash.push({ credits: STREAK_REPEAT_CREDITS, reason: `streak_day_${s.streak.count}`, key: `streak_${d.dateKey}_${s.streak.count}` });
    }
    if (inFirstWeek(s, nowMs) && !s.firstWeek.done.includes('activeDays5')) {
      const since = dateKey(s.startedAtMs);
      if (s.recentActiveDays.filter((k) => k >= since).length >= 5) {
        s.firstWeek.done.push('activeDays5'); s.hp = Math.max(s.hp, LEVEL_THRESHOLDS[2]);
      }
    }
  }
  const levelAfter = levelFor(s.hp);
  if (levelAfter > levelBefore) notices.push({ type: 'host_reward', key: `level_${levelAfter}`, title: `Level ${levelAfter}!`, body: `${LEVEL_PERKS[levelAfter]}. Open Amira to see what's new.` });
  else if (levelAfter < MAX_LEVEL && s.nearLevelNotified !== levelAfter + 1) {
    const start = LEVEL_THRESHOLDS[levelAfter - 1], next = LEVEL_THRESHOLDS[levelAfter], left = next - s.hp;
    if (left <= (next - start) * NEAR_LEVEL_SHARE) {
      s.nearLevelNotified = levelAfter + 1;
      notices.push({ type: 'host_level', key: `near_${levelAfter + 1}`, title: `${left.toLocaleString('en-US')} HP to Level ${levelAfter + 1}`, body: `${LEVEL_PERKS[levelAfter + 1]} is waiting for you.` });
    }
  }
  return { state: s, hpGained: s.hp - before, cash, notices };
};

// The week's bonus: medal percent, +1% from Level 8, +1% for a 4.7+ rating.
const weeklyBonus = (week, level) => {
  const medal = ['gold', 'silver', 'bronze'].find((m) => (week?.medals || []).includes(m));
  const ratingOk = int(week?.ratingCount) >= RATING_MIN_COUNT && week.ratingSum / week.ratingCount >= RATING_TARGET;
  const percent = medal ? MEDAL_BONUS_PERCENT[medal] + (level >= LEVEL_BONUS_PERCENT_FROM ? 1 : 0) + (ratingOk ? 1 : 0) : 0;
  const trophy = (week?.medals || []).includes('bronze') && (week?.challenges || []).includes('gifts5') && (week?.challenges || []).includes('fans10') && ratingOk;
  return { percent, credits: Math.floor((int(week?.hostCallCredits) * percent) / 100), trophy, medal: medal || null, ratingOk };
};

// Settles lastWeek once: returns the cash to pay and marks it settled.
const settleLastWeek = (stored, nowMs) => {
  const s = normalize(stored, nowMs);
  if (!s.lastWeek || s.lastWeek.settled) return { state: s, cash: [], bonus: null };
  const bonus = weeklyBonus(s.lastWeek, levelFor(s.hp)), cash = [];
  if (bonus.credits > 0) cash.push({ credits: bonus.credits, reason: `weekly_bonus_${bonus.percent}pct`, key: `week_${s.lastWeek.weekKey}` });
  if (bonus.trophy) { s.lifetime.trophies += 1; s.bonusChests += 1; }
  s.lastWeek = { ...s.lastWeek, settled: true, bonusPercent: bonus.percent, bonusCredits: bonus.credits, trophy: bonus.trophy };
  return { state: s, cash, bonus };
};

// Chests the host can open now.
const chestsAvailable = (stored, nowMs) => {
  const s = normalize(stored, nowMs), d = s.today, out = [];
  if (d.done.length >= 3 && !d.chests.includes('daily')) out.push('daily');
  if (d.done.length >= DAILY_TASKS.length && !d.chests.includes('big')) out.push('big');
  if (s.bonusChests > 0) out.push('bonus');
  return out;
};
// Picks a prize from the shown odds. roll is a number in [0, 1).
const rollChest = (kind, roll, roll2 = roll) => {
  const table = CHEST_ODDS[kind]; let at = roll * 100;
  const pick = table.find((p) => (at -= p.chance) < 0) || table[table.length - 1];
  if (pick.prize === 'credits') return { prize: 'credits', credits: Math.round((pick.min + roll2 * (pick.max - pick.min)) / 100) * 100 };
  return { prize: pick.prize, minutes: pick.minutes || null };
};
// Applies a chest prize. creditsGranted is what the reward pool actually paid.
const openChest = (stored, kind, prize, creditsGranted, nowMs) => {
  const s = normalize(stored, nowMs);
  if (kind === 'bonus') s.bonusChests -= 1; else s.today.chests.push(kind);
  let result = { ...prize };
  if (prize.prize === 'credits') {
    if (creditsGranted > 0) { s.today.chestCredits += creditsGranted; result = { prize: 'credits', credits: creditsGranted }; }
    else { addSpotlight(s, FALLBACK_SPOTLIGHT_MINUTES, nowMs); result = { prize: 'spotlight', minutes: FALLBACK_SPOTLIGHT_MINUTES, fallback: true }; }
  } else if (prize.prize === 'spotlight') addSpotlight(s, prize.minutes, nowMs);
  else if (prize.prize === 'shield') s.shields = Math.min(MAX_SHIELDS, s.shields + 1);
  else if (prize.prize === 'doubleHp') s.doubleHpUntilMs = Math.max(s.doubleHpUntilMs, nowMs) + prize.minutes * 60000;
  return { state: s, result };
};
const chestCreditsRoom = (stored, nowMs) => Math.max(0, CHEST_CREDITS_DAILY_CAP - normalize(stored, nowMs).today.chestCredits);

// What members and discovery may see about a host's journey.
const publicPerks = (stored, nowMs) => {
  const s = normalize(stored, nowMs), level = levelFor(s.hp);
  return { level, rank: rankFor(level).name, flame: s.streak.count >= FLAME_FROM_DAY,
    spotlightUntilMs: s.spotlightUntilMs > nowMs ? s.spotlightUntilMs : 0, crownUntilMs: s.crownUntilMs > nowMs ? s.crownUntilMs : 0 };
};
const leagueKeyFor = (countryCode, level) => `${/^[A-Z]{2}$/.test(countryCode || '') ? countryCode : 'XX'}_${rankFor(level).id}`;

const achievementsFor = (s) => {
  const values = { answeredCalls: s.lifetime.answeredCalls, paidMinutes: Math.floor(s.lifetime.paidSeconds / 60), incomeCredits: s.lifetime.incomeCredits,
    trophies: s.lifetime.trophies, bestStreak: s.streak.best, followers: s.lifetime.followers };
  return ACHIEVEMENTS.map((a) => { const value = values[a.metric], reached = a.steps.filter((x) => value >= x).length;
    return { id: a.id, title: a.title, value, reached, steps: a.steps, next: a.steps[reached] || null }; });
};

const levelProgress = (hp) => {
  const level = levelFor(hp), next = level < MAX_LEVEL ? level + 1 : null;
  return { level, hp: int(hp), levelStartsAt: LEVEL_THRESHOLDS[level - 1], nextLevel: next,
    nextAt: next ? LEVEL_THRESHOLDS[next - 1] : null, hpToNext: next ? LEVEL_THRESHOLDS[next - 1] - int(hp) : 0 };
};

// Everything the Journey screen and the rings card show.
const describe = (stored, nowMs, currentRate) => {
  const s = normalize(stored, nowMs), progress = levelProgress(s.hp), rank = rankFor(progress.level), d = s.today;
  const metric = (t) => Math.min(d[t.metric], t.target);
  const days = Array.from({ length: 7 }, (_, i) => { const key = dateKey(nowMs - (6 - i) * DAY_MS); return { dateKey: key, active: s.recentActiveDays.includes(key) }; });
  const nextStreak = STREAK_MILESTONES.find((m) => m.day > s.streak.count) || null;
  const weekMinutes = Math.floor(s.week.paidCallSeconds / 60);
  return {
    ...progress,
    rank: { id: rank.id, name: rank.name },
    nextRank: RANKS.find((r) => r.fromLevel > progress.level) ? (({ id, name, fromLevel, maxRate }) => ({ id, name, fromLevel, maxRate }))(RANKS.find((r) => r.fromLevel > progress.level)) : null,
    road: LEVEL_THRESHOLDS.map((at, i) => ({ level: i + 1, at, rank: rankFor(i + 1).name, perk: LEVEL_PERKS[i + 1], reached: progress.level >= i + 1 })),
    rate: { current: Number.isSafeInteger(currentRate) ? currentRate : null, ...rateRange(progress.level) },
    today: {
      dateKey: d.dateKey, done: d.done.length, total: DAILY_TASKS.length,
      tasks: DAILY_TASKS.map((t) => ({ id: t.id, title: t.title, hp: t.hp, target: t.metric === 'onlineMs' ? t.target / 60000 : t.target,
        progress: t.metric === 'onlineMs' ? Math.floor(metric(t) / 60000) : metric(t), unit: t.metric === 'onlineMs' ? 'minutes' : 'count', done: d.done.includes(t.id) })),
      onlineMinutes: Math.floor(d.onlineMs / 60000), answeredCalls: d.answeredCalls, replies: d.replies, active: d.active,
    },
    streak: { count: s.streak.count, best: s.streak.best, todayCounted: d.active, days: days.map((x) => ({ ...x, shielded: s.streak.shieldedDays.includes(x.dateKey) })),
      milestones: STREAK_MILESTONES.map((m) => ({ day: m.day, label: m.label, reached: s.streak.rewarded.includes(m.day) })),
      next: nextStreak ? { day: nextStreak.day, hp: nextStreak.hp, inDays: nextStreak.day - s.streak.count } : null,
      rule: 'Go online 1 hour and answer 1 call, or stay online 3 hours' },
    week: { weekKey: s.week.weekKey, paidMinutes: weekMinutes,
      medals: WEEKLY_MEDALS.map((m) => ({ id: m.id, minutes: m.minutes, hp: m.hp, reached: s.week.medals.includes(m.id) })) },
    firstWeek: inFirstWeek(s, nowMs) ? {
      dayNumber: Math.floor((nowMs - s.startedAtMs) / DAY_MS) + 1, endsAtMs: s.startedAtMs + FIRST_WEEK_DAYS * DAY_MS,
      steps: FIRST_WEEK_STEPS.map((x) => ({ id: x.id, title: x.title, hp: x.hp, reachLevel: x.reachLevel || null, done: s.firstWeek.done.includes(x.id) })),
    } : null,
    shields: s.shields,
    chests: { available: chestsAvailable(s, nowMs), bonus: s.bonusChests, odds: CHEST_ODDS, dailyCreditsCap: CHEST_CREDITS_DAILY_CAP },
    challenges: {
      gifts: { members: s.week.giftMembers.length, steps: GIFT_CHALLENGE.map((c) => ({ ...c, reached: s.week.challenges.includes(c.id) })) },
      fans: { followers: s.week.followers, steps: FAN_CHALLENGE.map((c) => ({ ...c, reached: s.week.challenges.includes(c.id) })) },
      rating: { count: s.week.ratingCount, average: s.week.ratingCount ? Math.round((s.week.ratingSum / s.week.ratingCount) * 10) / 10 : null, target: RATING_TARGET, minCount: RATING_MIN_COUNT },
      bonus: weeklyBonus(s.week, progress.level),
    },
    lastWeek: s.lastWeek && s.lastWeek.settled ? { weekKey: s.lastWeek.weekKey, bonusPercent: s.lastWeek.bonusPercent || 0, bonusCredits: s.lastWeek.bonusCredits || 0, trophy: Boolean(s.lastWeek.trophy) } : null,
    perks: { doubleHpUntilMs: s.doubleHpUntilMs > nowMs ? s.doubleHpUntilMs : 0, spotlightUntilMs: s.spotlightUntilMs > nowMs ? s.spotlightUntilMs : 0, crownUntilMs: s.crownUntilMs > nowMs ? s.crownUntilMs : 0, flame: s.streak.count >= FLAME_FROM_DAY },
    achievements: achievementsFor(s),
    levelUp: progress.level > s.levelSeen ? { from: s.levelSeen, to: progress.level, perks: Array.from({ length: progress.level - s.levelSeen }, (_, i) => LEVEL_PERKS[s.levelSeen + i + 1]) } : null,
  };
};

module.exports = {
  HOUR_MS, DAY_MS, LEVEL_THRESHOLDS, MAX_LEVEL, RANKS, RATE_STEP, LEVEL_PERKS, CREDITS_PER_HP, MEMBER_DAILY_HP_CAP,
  ONLINE_HP_PER_HOUR, ONLINE_HP_MAX_HOURS, FIVE_STAR_HP, ANSWERED_CALL_MIN_SECONDS, MAX_ONLINE_SESSION_MS,
  DAILY_TASKS, WEEKLY_MEDALS, STREAK_MILESTONES, FIRST_WEEK_STEPS, FIRST_WEEK_DAYS,
  GIFT_CHALLENGE, FAN_CHALLENGE, CHEST_ODDS, CHEST_CREDITS_DAILY_CAP, LEAGUE_PRIZES, LEAGUE_TOP_SPOTLIGHT, LEAGUE_SPOTLIGHT_MINUTES, LEAGUE_MIN_HOSTS, CROWN_DAYS,
  ACHIEVEMENTS, MEDAL_BONUS_PERCENT, MAX_SHIELDS, STREAK_REPEAT_CREDITS,
  weeklyBonus, settleLastWeek, chestsAvailable, rollChest, openChest, chestCreditsRoom, publicPerks, leagueKeyFor, achievementsFor, addSpotlight,
  dateKey, weekKey, previousDateKey, levelFor, rankFor, rateRange, validRate, clampRate, isActiveDay, normalize, applyEvent, levelProgress, describe,
};
