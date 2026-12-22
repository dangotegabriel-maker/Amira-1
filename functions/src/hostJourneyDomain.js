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
const STREAK_MILESTONES = Object.freeze([{ day: 3, hp: 50 }, { day: 7, hp: 100 }, { day: 14, hp: 200 }, { day: 30, hp: 500 }]);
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
  memberCredits: {}, incomeHp: 0, onlineHp: 0, done: [], active: false });
const isActiveDay = (day) => (day.onlineMs >= HOUR_MS && day.answeredCalls >= 1) || day.onlineMs >= 3 * HOUR_MS;

// Bring a stored journey up to "now": a new day or week starts fresh, and a missed
// day breaks the streak.
const normalize = (stored, nowMs) => {
  const s = stored && typeof stored === 'object' ? stored : {};
  const today = dateKey(nowMs), week = weekKey(nowMs);
  const day = s.today?.dateKey === today ? { ...emptyDay(today), ...s.today, memberCredits: { ...(s.today.memberCredits || {}) }, done: [...(s.today.done || [])] } : emptyDay(today);
  const wk = s.week?.weekKey === week ? { weekKey: week, paidCallSeconds: int(s.week.paidCallSeconds), medals: [...(s.week.medals || [])] } : { weekKey: week, paidCallSeconds: 0, medals: [] };
  const last = s.streak?.lastActiveDateKey || null;
  const alive = last === today || last === previousDateKey(today);
  const streak = { count: alive ? int(s.streak.count) : 0, lastActiveDateKey: last, best: int(s.streak?.best), rewarded: alive ? [...(s.streak?.rewarded || [])] : [] };
  return {
    hp: int(s.hp), startedAtMs: int(s.startedAtMs) || nowMs, today: day, week: wk, streak,
    recentActiveDays: (s.recentActiveDays || []).filter((k) => typeof k === 'string').slice(-30),
    firstWeek: { done: [...(s.firstWeek?.done || [])] }, levelSeen: int(s.levelSeen) || levelFor(s.hp),
    onlineSinceMs: int(s.onlineSinceMs) || null,
  };
};

const inFirstWeek = (s, nowMs) => nowMs - s.startedAtMs < FIRST_WEEK_DAYS * DAY_MS;

// Apply one event and every reward it unlocks. Returns the new state and the HP gained.
const applyEvent = (stored, event, nowMs) => {
  const s = normalize(stored, nowMs), d = s.today, before = s.hp;
  const award = (hp) => { s.hp += int(hp); };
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
      if (event.source === 'gift') firstWeekStep('firstGift');
      break;
    }
    case 'call': {
      const seconds = int(event.durationSeconds), paid = int(event.paidSeconds);
      if (seconds >= ANSWERED_CALL_MIN_SECONDS) d.answeredCalls += 1;
      s.week.paidCallSeconds += paid;
      if (paid > 0) firstWeekStep('firstCall');
      break;
    }
    case 'reply': d.replies = Math.min(1000, d.replies + 1); break;
    case 'story': d.stories += 1; firstWeekStep('firstStory'); break;
    case 'fiveStar': if (d.fiveStars < FIVE_STAR_DAILY_CAP) award(FIVE_STAR_HP); d.fiveStars += 1; break;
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
  WEEKLY_MEDALS.forEach((m) => { if (!s.week.medals.includes(m.id) && s.week.paidCallSeconds >= m.minutes * 60) { s.week.medals.push(m.id); award(m.hp); } });
  // The streak grows the first time a day becomes active.
  if (!d.active && isActiveDay(d)) {
    d.active = true;
    s.streak.count += 1; s.streak.lastActiveDateKey = d.dateKey; s.streak.best = Math.max(s.streak.best, s.streak.count);
    if (!s.recentActiveDays.includes(d.dateKey)) s.recentActiveDays = [...s.recentActiveDays, d.dateKey].slice(-30);
    STREAK_MILESTONES.forEach((m) => { if (s.streak.count >= m.day && !s.streak.rewarded.includes(m.day)) { s.streak.rewarded.push(m.day); award(m.hp); } });
    if (inFirstWeek(s, nowMs) && !s.firstWeek.done.includes('activeDays5')) {
      const since = dateKey(s.startedAtMs);
      if (s.recentActiveDays.filter((k) => k >= since).length >= 5) {
        s.firstWeek.done.push('activeDays5'); s.hp = Math.max(s.hp, LEVEL_THRESHOLDS[2]);
      }
    }
  }
  return { state: s, hpGained: s.hp - before };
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
    streak: { count: s.streak.count, best: s.streak.best, todayCounted: d.active, days,
      next: nextStreak ? { day: nextStreak.day, hp: nextStreak.hp, inDays: nextStreak.day - s.streak.count } : null,
      rule: 'Go online 1 hour and answer 1 call, or stay online 3 hours' },
    week: { weekKey: s.week.weekKey, paidMinutes: weekMinutes,
      medals: WEEKLY_MEDALS.map((m) => ({ id: m.id, minutes: m.minutes, hp: m.hp, reached: s.week.medals.includes(m.id) })) },
    firstWeek: inFirstWeek(s, nowMs) ? {
      dayNumber: Math.floor((nowMs - s.startedAtMs) / DAY_MS) + 1, endsAtMs: s.startedAtMs + FIRST_WEEK_DAYS * DAY_MS,
      steps: FIRST_WEEK_STEPS.map((x) => ({ id: x.id, title: x.title, hp: x.hp, reachLevel: x.reachLevel || null, done: s.firstWeek.done.includes(x.id) })),
    } : null,
    levelUp: progress.level > s.levelSeen ? { from: s.levelSeen, to: progress.level, perks: Array.from({ length: progress.level - s.levelSeen }, (_, i) => LEVEL_PERKS[s.levelSeen + i + 1]) } : null,
  };
};

module.exports = {
  HOUR_MS, DAY_MS, LEVEL_THRESHOLDS, MAX_LEVEL, RANKS, RATE_STEP, LEVEL_PERKS, CREDITS_PER_HP, MEMBER_DAILY_HP_CAP,
  ONLINE_HP_PER_HOUR, ONLINE_HP_MAX_HOURS, FIVE_STAR_HP, ANSWERED_CALL_MIN_SECONDS, MAX_ONLINE_SESSION_MS,
  DAILY_TASKS, WEEKLY_MEDALS, STREAK_MILESTONES, FIRST_WEEK_STEPS, FIRST_WEEK_DAYS,
  dateKey, weekKey, levelFor, rankFor, rateRange, validRate, clampRate, isActiveDay, normalize, applyEvent, levelProgress, describe,
};
