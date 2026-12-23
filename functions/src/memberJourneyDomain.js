'use strict';
// Member Journey: daily goals, the daily chest, the streak with shields, weekly
// medals and the first-week quest. Pure functions only: memberJourney.js reads
// and writes Firestore and calls these.
//
// Goals earn XP, which counts toward the existing Amira Level next to purchased
// Credits. Gifts pay Chat Passes and Quick Matches, never Credits: free Credits
// could be farmed with fake accounts and turned into host cash.
const { dateKey, weekKey, DAY_MS } = require('./hostJourneyDomain');

const DAILY_TASKS = Object.freeze([
  { id: 'checkIn', title: 'Collect your daily reward', metric: 'checkIns', target: 1, xp: 200, free: true },
  { id: 'visit5', title: 'Visit 5 host profiles', metric: 'visits', target: 5, xp: 150, free: true },
  { id: 'message10', title: 'Send 10 messages', metric: 'messages', target: 10, xp: 250, free: true },
  { id: 'talk5', title: 'Talk 5 minutes on video', metric: 'talkSeconds', target: 300, xp: 400 },
  { id: 'gift1', title: 'Send a gift', metric: 'gifts', target: 1, xp: 300 },
]);
// Three goals can always be done without buying anything.
const DAILY_CHESTS = Object.freeze([
  { id: 'chest', title: 'Daily chest', goals: 3, reward: Object.freeze({ freeMessages: 1 }) },
  { id: 'bigChest', title: 'Big daily chest', goals: 5, reward: Object.freeze({ freeMessages: 1, quickMatchCount: 1 }) },
]);
const WEEKLY_MEDALS = Object.freeze([
  { id: 'bronze', title: 'Bronze week', goals: 8, xp: 300, reward: Object.freeze({ freeMessages: 1 }) },
  { id: 'silver', title: 'Silver week', goals: 15, xp: 600, reward: Object.freeze({ freeMessages: 2, quickMatchCount: 1 }) },
  { id: 'gold', title: 'Gold week', goals: 25, xp: 1200, reward: Object.freeze({ freeMessages: 4, quickMatchCount: 2 }) },
]);
const STREAK_MILESTONES = Object.freeze([
  { day: 3, xp: 300, reward: Object.freeze({ freeMessages: 1 }) },
  { day: 7, xp: 700, reward: Object.freeze({ freeMessages: 2, quickMatchCount: 1 }) },
  { day: 14, xp: 1500, reward: Object.freeze({ freeMessages: 3, quickMatchCount: 2 }) },
  { day: 30, xp: 3000, reward: Object.freeze({ freeMessages: 5, quickMatchCount: 3 }) },
  { day: 60, xp: 5000, reward: Object.freeze({ freeMessages: 8, quickMatchCount: 4 }) },
  { day: 100, xp: 10000, reward: Object.freeze({ freeMessages: 12, quickMatchCount: 6 }) },
]);
const SHIELD_EVERY_DAYS = 7, MAX_SHIELDS = 2;
const FIRST_WEEK_DAYS = 7;
const FIRST_WEEK_STEPS = Object.freeze([
  { id: 'profile', title: 'Add a photo and a bio', xp: 500 },
  { id: 'visits5', title: 'Visit 5 host profiles', xp: 200 },
  { id: 'follow3', title: 'Follow 3 hosts', xp: 300 },
  { id: 'firstMessage', title: 'Send your first message', xp: 300 },
  { id: 'firstMatch', title: 'Try a Quick Match', xp: 500 },
  { id: 'activeDays5', title: 'Come back on 5 of the 7 days', xp: 700 },
]);
const FIRST_WEEK_REWARD = Object.freeze({ freeMessages: 5, quickMatchCount: 2 });

const int = (v) => (Number.isSafeInteger(v) && v > 0 ? v : 0);
const strings = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
const dayNumber = (key) => (typeof key === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(key) ? Date.parse(`${key}T00:00:00Z`) / DAY_MS : NaN);
const keyOf = (number) => dateKey(number * DAY_MS);
const emptyDay = (key) => ({ dateKey: key, checkIns: 0, visits: 0, messages: 0, talkSeconds: 0, gifts: 0, done: [], chests: [] });

// Whole days with no check-in between the last one and today.
const missedDays = (lastKey, todayKey) => { const gap = dayNumber(todayKey) - dayNumber(lastKey) - 1; return Number.isFinite(gap) ? Math.max(0, gap) : 0; };

// Bring a stored journey up to "now": a new day or week starts fresh, and the streak
// ends once more days were missed than there are shields to cover them.
const normalize = (stored, nowMs) => {
  const s = stored && typeof stored === 'object' ? stored : {};
  const today = dateKey(nowMs), week = weekKey(nowMs), last = s.streak?.lastDateKey || null;
  const shields = Math.min(MAX_SHIELDS, int(s.streak?.shields));
  const missed = last ? missedDays(last, today) : 0, alive = Boolean(last) && missed <= shields;
  return {
    startedAtMs: int(s.startedAtMs) || nowMs,
    today: s.today?.dateKey === today ? { ...emptyDay(today), ...s.today, done: strings(s.today.done), chests: strings(s.today.chests) } : emptyDay(today),
    week: s.week?.weekKey === week ? { weekKey: week, goals: int(s.week.goals), medals: strings(s.week.medals) } : { weekKey: week, goals: 0, medals: [] },
    streak: { count: alive ? int(s.streak.count) : 0, best: int(s.streak?.best), lastDateKey: last, shields, rewarded: alive ? (s.streak.rewarded || []).filter(Number.isSafeInteger) : [] },
    streakSeeded: s.streakSeeded === true,
    checkInDays: strings(s.checkInDays).slice(-30), shieldDays: strings(s.shieldDays).slice(-30),
    firstWeek: { done: strings(s.firstWeek?.done), visits: int(s.firstWeek?.visits), follows: int(s.firstWeek?.follows) },
    gifts: Array.isArray(s.gifts) ? s.gifts.map((g) => ({ ...g })) : [],
    levelSeen: Number.isSafeInteger(s.levelSeen) && s.levelSeen >= 0 ? s.levelSeen : null,
  };
};

// Missed days a shield is covering right now. The check-in calendar uses this too, so
// a covered day resets neither the streak nor the calendar.
const coveredDays = (state, todayKey) => {
  const missed = state.streak.lastDateKey ? missedDays(state.streak.lastDateKey, todayKey) : 0;
  return state.streak.count > 0 && missed <= state.streak.shields ? missed : 0;
};

// Members who were already checking in before Journey existed keep their run.
const seedStreak = (state, checkIn, nowMs) => {
  if (state.streakSeeded) return state;
  const next = { ...state, streakSeeded: true }, last = checkIn?.lastClaimDate, day = int(checkIn?.lastRewardDay);
  if (state.streak.lastDateKey || !Number.isFinite(dayNumber(last)) || !day || missedDays(last, dateKey(nowMs)) > 0) return next;
  return { ...next, streak: { ...state.streak, count: day, best: Math.max(state.streak.best, day), lastDateKey: last,
    rewarded: STREAK_MILESTONES.filter((m) => m.day <= day).map((m) => m.day) },
    checkInDays: Array.from({ length: day }, (_, i) => keyOf(dayNumber(last) - (day - 1 - i))) };
};

const inFirstWeek = (s, nowMs) => nowMs - s.startedAtMs < FIRST_WEEK_DAYS * DAY_MS;

// Apply one event and everything it unlocks. Returns the new state and the XP gained.
const applyEvent = (stored, event, nowMs) => {
  const s = normalize(stored, nowMs), d = s.today;
  let xp = 0;
  const gift = (id, title, reward) => s.gifts.push({ id, title, reward: { ...reward } });
  const firstWeekStep = (id) => {
    if (!inFirstWeek(s, nowMs) || s.firstWeek.done.includes(id)) return;
    s.firstWeek.done.push(id); xp += FIRST_WEEK_STEPS.find((x) => x.id === id).xp;
    if (s.firstWeek.done.length === FIRST_WEEK_STEPS.length) gift('firstWeek', 'First week finished', FIRST_WEEK_REWARD);
  };
  switch (event?.type) {
    case 'checkIn': {
      if (s.streak.lastDateKey === d.dateKey) break;
      const covered = coveredDays(s, d.dateKey), lastDay = dayNumber(s.streak.lastDateKey);
      for (let i = 1; i <= covered; i += 1) s.shieldDays.push(keyOf(lastDay + i));
      s.streak.shields -= covered;
      s.streak.count += 1; s.streak.best = Math.max(s.streak.best, s.streak.count); s.streak.lastDateKey = d.dateKey;
      s.checkInDays = [...s.checkInDays, d.dateKey].slice(-30); s.shieldDays = s.shieldDays.slice(-30);
      if (s.streak.count % SHIELD_EVERY_DAYS === 0) s.streak.shields = Math.min(MAX_SHIELDS, s.streak.shields + 1);
      STREAK_MILESTONES.forEach((m) => {
        if (s.streak.count < m.day || s.streak.rewarded.includes(m.day)) return;
        s.streak.rewarded.push(m.day); xp += m.xp; gift(`streak_${m.day}_${d.dateKey}`, `${m.day}-day streak`, m.reward);
      });
      d.checkIns = 1;
      if (s.checkInDays.filter((k) => k >= dateKey(s.startedAtMs)).length >= 5) firstWeekStep('activeDays5');
      break;
    }
    case 'visit': d.visits += 1; if (inFirstWeek(s, nowMs)) { s.firstWeek.visits += 1; if (s.firstWeek.visits >= 5) firstWeekStep('visits5'); } break;
    case 'message': d.messages += 1; firstWeekStep('firstMessage'); break;
    case 'talk': d.talkSeconds += int(event.seconds); break;
    case 'gift': d.gifts += 1; break;
    case 'match': firstWeekStep('firstMatch'); break;
    case 'follow': if (inFirstWeek(s, nowMs)) { s.firstWeek.follows += 1; if (s.firstWeek.follows >= 3) firstWeekStep('follow3'); } break;
    case 'profile': if (event.complete === true) firstWeekStep('profile'); break;
    default: break;
  }
  DAILY_TASKS.forEach((t) => { if (!d.done.includes(t.id) && d[t.metric] >= t.target) { d.done.push(t.id); s.week.goals += 1; xp += t.xp; } });
  DAILY_CHESTS.forEach((c) => { if (!d.chests.includes(c.id) && d.done.length >= c.goals) { d.chests.push(c.id); gift(`${c.id}_${d.dateKey}`, c.title, c.reward); } });
  WEEKLY_MEDALS.forEach((m) => { if (!s.week.medals.includes(m.id) && s.week.goals >= m.goals) { s.week.medals.push(m.id); xp += m.xp; gift(`medal_${m.id}_${s.week.weekKey}`, m.title, m.reward); } });
  return { state: s, xpGained: xp };
};

// The one evening reminder a member may get: a streak that really ends tonight comes
// first, then a gift nobody opened. `key` stops the same reminder going out twice.
const reminderFor = (stored, nowMs) => {
  const s = normalize(stored, nowMs), today = s.today.dateKey, last = s.streak.lastDateKey;
  const shieldsLeft = s.streak.shields - coveredDays(s, today);
  if (s.streak.count >= 2 && last !== today && shieldsLeft <= 0) {
    return { type: 'member_streak', key: today, title: `Your ${s.streak.count}-day streak ends tonight`, body: 'Collect your daily reward to keep it going.' };
  }
  const waiting = s.gifts.length;
  if (!waiting) return null;
  return { type: 'member_reward', key: s.gifts[waiting - 1].id, title: waiting === 1 ? 'A gift is waiting for you' : `${waiting} gifts are waiting for you`, body: 'Open Amira to see what you got.' };
};

// Everything the Journey screen, the goals card and the feed pill show. `level` is
// levelDomain.progress() and `milestones` the level rewards with their claim state.
const describe = (stored, nowMs, { level, thresholds = [], milestones = [] }) => {
  const s = normalize(stored, nowMs), d = s.today, today = d.dateKey, covered = coveredDays(s, today);
  const nextStreak = STREAK_MILESTONES.find((m) => m.day > s.streak.count) || null;
  const nextChest = DAILY_CHESTS.find((c) => !d.chests.includes(c.id)) || null;
  const lastDay = dayNumber(s.streak.lastDateKey);
  const coveredNow = Array.from({ length: covered }, (_, i) => keyOf(lastDay + i + 1));
  const rewardAt = (n) => milestones.find((m) => m.level === n) || null;
  const levelSeen = s.levelSeen ?? level.level;
  return {
    level: level.level, xp: level.qualifyingCredits, levelStartsAt: thresholds[level.level] || 0,
    nextLevel: level.nextLevel, nextAt: level.nextAt, xpToNext: level.creditsToNext,
    road: thresholds.map((at, n) => ({ level: n, at, reached: level.level >= n, reward: rewardAt(n)?.reward || null, claimed: Boolean(rewardAt(n)?.claimed) })),
    levelUp: level.level > levelSeen ? { from: levelSeen, to: level.level } : null,
    levelRewards: milestones.filter((m) => m.eligible).map((m) => ({ level: m.level, reward: m.reward })),
    gifts: s.gifts,
    today: { dateKey: today, done: d.done.length, total: DAILY_TASKS.length,
      tasks: DAILY_TASKS.map((t) => ({ id: t.id, title: t.title, xp: t.xp, free: Boolean(t.free), done: d.done.includes(t.id), unit: t.metric === 'talkSeconds' ? 'minutes' : 'count',
        target: t.metric === 'talkSeconds' ? t.target / 60 : t.target, progress: t.metric === 'talkSeconds' ? Math.floor(Math.min(d.talkSeconds, t.target) / 60) : Math.min(d[t.metric], t.target) })),
      chests: DAILY_CHESTS.map((c) => ({ id: c.id, title: c.title, goals: c.goals, reward: c.reward, reached: d.chests.includes(c.id) })),
      nextChest: nextChest ? { id: nextChest.id, title: nextChest.title, goalsLeft: nextChest.goals - d.done.length, reward: nextChest.reward } : null },
    streak: { count: s.streak.count, best: s.streak.best, shields: s.streak.shields - covered, maxShields: MAX_SHIELDS, shieldEveryDays: SHIELD_EVERY_DAYS,
      todayCounted: s.streak.lastDateKey === today,
      days: Array.from({ length: 7 }, (_, i) => { const key = dateKey(nowMs - (6 - i) * DAY_MS); return { dateKey: key, state: s.checkInDays.includes(key) ? 'done' : s.shieldDays.includes(key) || coveredNow.includes(key) ? 'shield' : 'none' }; }),
      next: nextStreak ? { day: nextStreak.day, inDays: nextStreak.day - s.streak.count, xp: nextStreak.xp, reward: nextStreak.reward } : null },
    week: { weekKey: s.week.weekKey, goals: s.week.goals, medals: WEEKLY_MEDALS.map((m) => ({ id: m.id, goals: m.goals, xp: m.xp, reward: m.reward, reached: s.week.medals.includes(m.id) })) },
    firstWeek: inFirstWeek(s, nowMs) ? { dayNumber: Math.floor((nowMs - s.startedAtMs) / DAY_MS) + 1, reward: FIRST_WEEK_REWARD,
      steps: FIRST_WEEK_STEPS.map((x) => ({ id: x.id, title: x.title, xp: x.xp, done: s.firstWeek.done.includes(x.id) })) } : null,
  };
};

module.exports = { DAY_MS, DAILY_TASKS, DAILY_CHESTS, WEEKLY_MEDALS, STREAK_MILESTONES, SHIELD_EVERY_DAYS, MAX_SHIELDS, FIRST_WEEK_STEPS, FIRST_WEEK_REWARD,
  dateKey, weekKey, normalize, coveredDays, seedStreak, applyEvent, reminderFor, describe };
