const J = require('../memberJourneyDomain');
const L = require('../levelDomain');
const { createMemberJourney } = require('../memberJourney');
const { createConsumerLevels } = require('../consumerLevels');
const { createConsumerRewards } = require('../consumerRewards');

class HttpsError extends Error { constructor(code, message) { super(message); this.code = code; } }
const T0 = Date.parse('2026-12-21T08:00:00Z'); // a Monday
const D = J.DAY_MS;
const OLD = { startedAtMs: T0 - 60 * D };
const run = (state, events, at = T0) => events.reduce((acc, e) => { const r = J.applyEvent(acc.state, e, at); return { state: r.state, xp: acc.xp + r.xpGained }; }, { state, xp: 0 });
const times = (n, e) => Array.from({ length: n }, () => e);
const checkInDays = (days, state = OLD) => days.reduce((s, n) => J.applyEvent(s, { type: 'checkIn' }, T0 + n * D).state, state);

describe('daily goals and chests', () => {
  test('three free goals open the daily chest, all five open the big one, each once', () => {
    let r = run(OLD, [{ type: 'checkIn' }, ...times(5, { type: 'visit' }), ...times(12, { type: 'message' })]);
    expect(r.xp).toBe(200 + 150 + 250);
    expect(r.state.gifts.map((g) => g.id)).toEqual(['chest_2026-12-21']);
    r = run(r.state, [{ type: 'talk', seconds: 299 }]);
    expect(r.xp).toBe(0);
    r = run(r.state, [{ type: 'talk', seconds: 1 }, { type: 'gift' }, { type: 'gift' }]);
    expect(r.xp).toBe(700);
    expect(r.state.gifts.map((g) => g.id)).toEqual(['chest_2026-12-21', 'bigChest_2026-12-21']);
  });
  test('the chest never needs a paid goal', () => expect(J.DAILY_TASKS.filter((t) => t.free).length).toBeGreaterThanOrEqual(J.DAILY_CHESTS[0].goals));
  test('no gift ever contains Credits', () => {
    const rewards = [...J.DAILY_CHESTS, ...J.WEEKLY_MEDALS, ...J.STREAK_MILESTONES].map((x) => x.reward).concat(J.FIRST_WEEK_REWARD, Object.values(L.STARTER_MILESTONES));
    rewards.forEach((r) => expect(Object.keys(r).every((k) => ['freeMessages', 'quickMatchCount'].includes(k))).toBe(true));
  });
  test('a new day resets goals and an unopened chest stays', () => {
    const { state } = run(OLD, [{ type: 'checkIn' }, ...times(5, { type: 'visit' }), ...times(10, { type: 'message' })]);
    const next = J.normalize(state, T0 + D);
    expect(next.today.done).toEqual([]);
    expect(next.gifts).toHaveLength(1);
    expect(next.week.goals).toBe(3);
  });
});

describe('weekly medals', () => {
  test('finished goals earn medals once a week and reset on Monday', () => {
    let s = OLD, xp = 0;
    for (let day = 0; day < 5; day += 1) { const r = run(s, [{ type: 'checkIn' }, ...times(5, { type: 'visit' }), ...times(10, { type: 'message' })], T0 + day * D); s = r.state; xp += r.xp; }
    expect(s.week).toMatchObject({ goals: 15, medals: ['bronze', 'silver'] });
    expect(s.gifts.map((g) => g.id)).toEqual(expect.arrayContaining(['medal_bronze_2026-12-21', 'medal_silver_2026-12-21']));
    expect(xp).toBe(5 * 600 + 300 + 600 + 300); // goals + medals + 3-day streak
    expect(J.normalize(s, T0 + 7 * D).week).toMatchObject({ goals: 0, medals: [] });
  });
});

describe('streak and shields', () => {
  test('seven days earn a shield, which covers one missed day', () => {
    let s = checkInDays([0, 1, 2, 3, 4, 5, 6]);
    expect(s.streak).toMatchObject({ count: 7, shields: 1 });
    expect(J.describe(s, T0 + 8 * D, { level: L.progress({}) }).streak).toMatchObject({ count: 7, shields: 0, todayCounted: false });
    s = checkInDays([8], s);
    expect(s.streak).toMatchObject({ count: 8, shields: 0 });
    expect(s.shieldDays).toEqual(['2026-12-28']);
  });
  test('without a shield a missed day starts over, and milestones can be earned again', () => {
    const s = checkInDays([0, 1, 2, 4]);
    expect(s.streak).toMatchObject({ count: 1, best: 3 });
    expect(checkInDays([5, 6], s).gifts.map((g) => g.id)).toEqual(['streak_3_2026-12-23', 'streak_3_2026-12-27']);
  });
  test('two missed days need two shields; shields are capped', () => {
    expect(checkInDays([9], checkInDays([0, 1, 2, 3, 4, 5, 6])).streak.count).toBe(1);
    const s = checkInDays(Array.from({ length: 21 }, (_, i) => i));
    expect(s.streak.shields).toBe(J.MAX_SHIELDS);
    expect(checkInDays([23], s).streak).toMatchObject({ count: 22, shields: 0 });
  });
  test('checking in twice on one day counts once', () => expect(checkInDays([0, 0]).streak.count).toBe(1));
  test('an existing check-in run carries over without paying old milestones', () => {
    const s = J.seedStreak(J.normalize(OLD, T0), { lastClaimDate: '2026-12-20', lastRewardDay: 4 }, T0);
    expect(s.streak).toMatchObject({ count: 4, rewarded: [3] });
    expect(J.applyEvent(s, { type: 'checkIn' }, T0)).toMatchObject({ xpGained: 200, state: { gifts: [] } });
    expect(J.seedStreak(J.normalize(OLD, T0), { lastClaimDate: '2026-12-18', lastRewardDay: 4 }, T0).streak.count).toBe(0);
  });
});

test('a reminder never warns about a streak that a shield still protects', () => {
  const at = (shields, last, count = 7) => J.reminderFor({ startedAtMs: 1, streak: { count, lastDateKey: last, shields } }, T0);
  expect(at(0, '2026-12-20')).toMatchObject({ type: 'member_streak', title: 'Your 7-day streak ends tonight' });
  expect(at(1, '2026-12-20')).toBeNull();
  expect(at(1, '2026-12-19')).toMatchObject({ type: 'member_streak' }); // the only shield already covers yesterday
  expect(at(2, '2026-12-19')).toBeNull();
  expect(at(0, '2026-12-21')).toBeNull();
  expect(at(0, '2026-12-20', 1)).toBeNull();
});

test('the first week pays each step once and a gift for finishing', () => {
  let s = checkInDays([0, 1, 2, 3, 4], { startedAtMs: T0 });
  s = run(s, [{ type: 'profile', complete: true }, ...times(5, { type: 'visit' }), ...times(3, { type: 'follow' }), { type: 'message' }, { type: 'match' }], T0 + 4 * D).state;
  expect(s.firstWeek.done).toHaveLength(6);
  expect(s.gifts.filter((g) => g.id === 'firstWeek')).toEqual([{ id: 'firstWeek', title: 'First week finished', reward: J.FIRST_WEEK_REWARD }]);
  expect(J.describe(s, T0 + 8 * D, { level: L.progress({}) }).firstWeek).toBeNull();
});

test('XP counts toward the Level next to purchases, and refunds leave it alone', () => {
  expect(L.progress({ lifetimeQualifyingPurchasedCredits: 9000, activityPoints: 1000 })).toMatchObject({ level: 1, qualifyingCredits: 10000 });
  const bought = L.recordVerifiedPurchase({ activityPoints: 500 }, null, { verified: true, purchaseId: 'p', consumerUid: 'c', qualifyingCredits: 100 });
  expect(L.reverseVerifiedPurchase(bought.account, bought.purchase, { verified: true, consumerUid: 'c', reversalId: 'r', qualifyingCredits: 100 }).account).toMatchObject({ activityPoints: 500, lifetimeQualifyingPurchasedCredits: 0 });
});

describe('service', () => {
  const docs = new Map(); let queue, nowMs;
  const snap = (path) => ({ exists: docs.has(path), data: () => structuredClone(docs.get(path)) });
  const db = { doc: (path) => ({ path, get: async () => snap(path) }),
    collection: (name) => ({ where: (field, _op, values) => ({ get: async () => ({ docs: [...docs.keys()].filter((k) => k.startsWith(`${name}/`) && k.split('/').length === 2 && values.includes(field.split('.').reduce((v, f) => v?.[f], docs.get(k)))).map((k) => ({ id: k.split('/')[1], data: () => structuredClone(docs.get(k)) })) }) }) }),
    runTransaction: (work) => {
    const next = queue.then(async () => {
      const writes = [];
      const tx = { get: async (ref) => { if (writes.length) throw Error('Reads before writes'); return snap(ref.path); },
        set: (ref, value, options) => writes.push([ref.path, value, options]),
        create: (ref, value) => { if (docs.has(ref.path)) throw Error('duplicate'); writes.push([ref.path, value]); } };
      const value = await work(tx);
      writes.forEach(([path, data, options]) => docs.set(path, options?.merge ? { ...docs.get(path), ...data } : data));
      return value;
    });
    queue = next.catch(() => {}); return next;
  } };
  const FieldValue = { serverTimestamp: () => 'now' }, base = { db, FieldValue, HttpsError };
  const levels = createConsumerLevels(base);
  const journey = createMemberJourney({ ...base, levels, now: () => nowMs });
  const rewards = createConsumerRewards({ ...base, journey, clock: () => nowMs });
  beforeEach(() => { docs.clear(); queue = Promise.resolve(); nowMs = T0;
    docs.set('users/c', { createdAt: T0 - 60 * D }); docs.set('users/h', { hostStatus: { isApproved: true } }); });

  test('check-in moves the streak, XP and calendar in one step', async () => {
    const result = await rewards.claim('c');
    expect(result).toMatchObject({ claimed: true, streak: { count: 1, shields: 0 } });
    expect(docs.get('consumerLevels/c').activityPoints).toBe(200);
    await rewards.claim('c');
    expect(docs.get('consumerLevels/c').activityPoints).toBe(200);
  });
  test('a shield keeps the 7-day calendar going too', async () => {
    for (let i = 0; i < 7; i += 1) { nowMs = T0 + i * D; await rewards.claim('c'); }
    nowMs = T0 + 8 * D;
    expect(await rewards.dashboard('c')).toMatchObject({ nextDay: 1, streak: { count: 7, shields: 0 } });
    await rewards.claim('c'); nowMs += D;
    expect(await rewards.claim('c')).toMatchObject({ streak: { count: 9 }, checkIn: { lastRewardDay: 2 } });
    nowMs += 2 * D;
    expect(await rewards.claim('c')).toMatchObject({ streak: { count: 1 }, checkIn: { lastRewardDay: 1 } });
  });
  test('the evening job reminds only members with something to lose or open, and skips demo accounts', async () => {
    const member = (uid, journeyState, user = {}) => { docs.set(`users/${uid}`, user); docs.set(`memberJourney/${uid}`, { startedAtMs: 1, ...journeyState }); };
    const streak = (count, lastDateKey, shields = 0) => ({ streak: { count, lastDateKey, shields } });
    member('ending', streak(4, '2026-12-20')); member('safe', streak(4, '2026-12-21')); member('broken', streak(4, '2026-12-19'));
    member('gift', { ...streak(1, '2026-12-21'), gifts: [{ id: 'chest_2026-12-21', title: 'Daily chest', reward: { freeMessages: 1 } }] });
    member('demo', streak(4, '2026-12-20'), { isDemo: true }); member('host', streak(4, '2026-12-20'), { hostStatus: { isApproved: true } });
    const notify = jest.fn(async (uid) => { if (uid === 'ending') throw Error('push down'); return { written: true }; });
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    expect((await journey.nudge({ notify })).sent).toBe(1); warn.mockRestore();
    expect(notify.mock.calls.map((c) => [c[0], c[1], c[4]])).toEqual([
      ['ending', 'member_streak', { key: '2026-12-21', screen: 'MemberJourney' }], ['gift', 'member_reward', { key: 'chest_2026-12-21', screen: 'MemberJourney' }]]);
  });
  test('trigger retries and the daily evidence copy count once', async () => {
    const seen = { period: 'all', criterion: 'VIEW_HOST_PROFILE' };
    await journey.fromActivity('c', 'e1', seen); await journey.fromActivity('c', 'e1', seen);
    await journey.fromActivity('c', 'e1_day', { ...seen, period: '2026-12-21' });
    expect(docs.get('memberJourney/c').today.visits).toBe(1);
  });
  test('hosts never get a member journey', async () => {
    expect(await journey.fromGift('g', { status: 'succeeded', consumerUid: 'h' })).toEqual({ applied: false });
    await expect(journey.dashboard('h')).rejects.toMatchObject({ code: 'permission-denied' });
    expect(docs.has('memberJourney/h')).toBe(false);
  });
  test('a chest opens once even when tapped twice, and unknown gifts are refused', async () => {
    await rewards.claim('c');
    const before = docs.get('consumerRewards/c').freeMessages;
    for (let i = 0; i < 5; i += 1) await journey.fromActivity('c', `v${i}`, { period: 'all', criterion: 'VIEW_HOST_PROFILE' });
    for (let i = 0; i < 10; i += 1) await journey.fromActivity('c', `m${i}`, { period: 'all', criterion: 'SEND_ELIGIBLE_MESSAGE' });
    const [a, b] = await Promise.all([journey.claimGift('c', { id: 'chest_2026-12-21' }), journey.claimGift('c', { id: 'chest_2026-12-21' })]);
    expect([a.idempotent, b.idempotent]).toEqual([false, true]);
    expect(docs.get('consumerRewards/c').freeMessages).toBe(before + 1);
    await expect(journey.claimGift('c', { id: 'bigChest_2026-12-21' })).rejects.toMatchObject({ code: 'failed-precondition' });
    await expect(journey.claimGift('c', { id: '../x' })).rejects.toMatchObject({ code: 'invalid-argument' });
  });
  test('reaching a level shows once and its gift can be collected', async () => {
    await journey.dashboard('c');
    docs.set('consumerLevels/c', { consumerUid: 'c', lifetimeQualifyingPurchasedCredits: 9900 });
    await rewards.claim('c');
    const view = await journey.dashboard('c');
    expect(view).toMatchObject({ level: 1, levelStartsAt: 10000, nextAt: 30000, levelUp: { from: 0, to: 1 }, levelRewards: [{ level: 1, reward: { freeMessages: 3 } }] });
    expect(view.road).toHaveLength(11);
    await levels.claim('c', { level: 1 }); await journey.acknowledgeLevelUp('c');
    expect(await journey.dashboard('c')).toMatchObject({ levelUp: null, levelRewards: [] });
  });
  test('talk time comes from finished calls the member made', async () => {
    await journey.fromCallHistory('x', { status: 'ended', callerId: 'c', durationSeconds: 320 });
    await journey.fromCallHistory('y', { status: 'missed', callerId: 'c', durationSeconds: 0 });
    expect(docs.get('memberJourney/c').today).toMatchObject({ talkSeconds: 320, done: ['talk5'] });
  });
});
