const { createNotifications, pushDecision } = require('../notifications');
const { createRewardBudget, poolFor, configOf, previousMonthKey } = require('../rewardBudget');
class HttpsError extends Error { constructor(code, message) { super(message); this.code = code; } }
const TOKEN = 'ExponentPushToken[abcdefghijklmnop]';
const DAY = Date.parse('2026-12-23T12:00:00Z'), NIGHT = Date.parse('2026-12-23T23:30:00Z');
const fakeDb = (seed = {}) => {
  const data = new Map(Object.entries(seed)); let n = 0;
  const snap = (path) => ({ exists: data.has(path), data: () => data.get(path) });
  const ref = (path) => ({ path, get: async () => snap(path), set: async (v, o) => data.set(path, o?.merge ? deep(data.get(path), v) : v) });
  const deep = (a = {}, b = {}) => { const out = { ...a }; for (const [k, v] of Object.entries(b)) out[k] = v && typeof v === 'object' && !Array.isArray(v) && a?.[k] && typeof a[k] === 'object' ? deep(a[k], v) : v; return out; };
  const db = { doc: ref, collection: (path) => ({ doc: () => ref(`${path}/n${++n}`) }), runTransaction: async (work) => {
    const writes = [];
    const tx = { get: async (r) => snap(r.path), set: (r, v, o) => writes.push(() => data.set(r.path, o?.merge ? deep(data.get(r.path), v) : v)),
      create: (r, v) => writes.push(() => { if (data.has(r.path)) throw new Error('exists'); data.set(r.path, v); }) };
    const result = await work(tx); writes.forEach((w) => w()); return result;
  } };
  return { db, data };
};

describe('push decision', () => {
  test('needs a token, respects mute, quiet hours and 2 reminders a day', () => {
    expect(pushDecision({ prefs: {}, type: 'host_streak', nowMs: DAY })).toMatchObject({ push: false, reason: 'no_token' });
    expect(pushDecision({ prefs: { tokens: [TOKEN], muted: { host_streak: true } }, type: 'host_streak', nowMs: DAY })).toMatchObject({ reason: 'muted' });
    expect(pushDecision({ prefs: { tokens: [TOKEN] }, type: 'host_streak', nowMs: NIGHT })).toMatchObject({ reason: 'quiet_hours' });
    expect(pushDecision({ prefs: { tokens: [TOKEN], reminders: { dateKey: '2026-12-23', count: 2 } }, type: 'host_streak', nowMs: DAY })).toMatchObject({ reason: 'daily_limit' });
    expect(pushDecision({ prefs: { tokens: [TOKEN], reminders: { dateKey: '2026-12-22', count: 2 } }, type: 'host_streak', nowMs: DAY })).toMatchObject({ push: true });
    // Non-reminder types (a reward paid, a level reached) ignore the limit.
    expect(pushDecision({ prefs: { tokens: [TOKEN] }, type: 'host_reward', nowMs: NIGHT })).toMatchObject({ push: true, reminder: false });
  });
});

describe('notify', () => {
  test('writes a notice, pushes, counts reminders, and a key makes it idempotent', async () => {
    const { db, data } = fakeDb({ 'pushTokens/u': { tokens: [TOKEN] } });
    const fetchImpl = jest.fn(async () => ({ json: async () => ({ data: [{ status: 'ok' }] }) }));
    const n = createNotifications({ db, HttpsError, FieldValue: { serverTimestamp: () => null }, fetchImpl, now: () => DAY });
    await expect(n.notify('u', 'host_streak', 'Streak', 'Go online', { key: 'd1' })).resolves.toMatchObject({ written: true, pushed: true });
    await expect(n.notify('u', 'host_streak', 'Streak', 'Go online', { key: 'd1' })).resolves.toMatchObject({ duplicate: true });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetchImpl.mock.calls[0][1].body)[0]).toMatchObject({ to: TOKEN, title: 'Streak', data: { type: 'host_streak', key: 'd1' } });
    expect(data.get('users/u/notices/host_streak_d1')).toMatchObject({ type: 'host_streak', isRead: false, pushed: true });
    expect(data.get('pushTokens/u').reminders).toEqual({ dateKey: '2026-12-23', count: 1 });
  });
  test('drops tokens Expo says are gone; no token still writes the notice', async () => {
    const { db, data } = fakeDb({ 'pushTokens/u': { tokens: [TOKEN] } });
    const fetchImpl = async () => ({ json: async () => ({ data: [{ status: 'error', details: { error: 'DeviceNotRegistered' } }] }) });
    const n = createNotifications({ db, HttpsError, FieldValue: { serverTimestamp: () => null }, fetchImpl, now: () => DAY });
    await n.notify('u', 'host_reward', 'Paid', 'Bonus');
    expect(data.get('pushTokens/u').tokens).toEqual([]);
    await expect(n.notify('v', 'member_streak', 'Hi', 'There')).resolves.toMatchObject({ written: true, pushed: false, reason: 'no_token' });
  });
  test('register keeps the newest 3 tokens; bad input is refused', async () => {
    const { db, data } = fakeDb();
    const n = createNotifications({ db, HttpsError, FieldValue: { serverTimestamp: () => null }, fetchImpl: jest.fn() });
    for (const t of ['a', 'b', 'c', 'd']) await n.registerToken('u', { token: `ExponentPushToken[${t.repeat(12)}]` });
    expect(data.get('pushTokens/u').tokens).toHaveLength(3);
    await expect(n.registerToken('u', { token: 'nope' })).rejects.toMatchObject({ code: 'invalid-argument' });
    await expect(n.setMuted('u', { type: 'host_league', muted: true })).resolves.toMatchObject({ muted: { host_league: true } });
  });
});

describe('reward budget', () => {
  test('pool is 5% of last month commission, first month uses the starting pool', () => {
    const config = configOf({});
    expect(poolFor({ accruedNow: 5000000, previous: null, config })).toBe(1000000);
    expect(poolFor({ accruedNow: 5000000, previous: { accruedAtStart: 1000000 }, config })).toBe(200000);
    expect(poolFor({ accruedNow: 5, previous: null, config: configOf({ enabled: false }) })).toBe(0);
    expect(previousMonthKey('2027-01')).toBe('2026-12');
  });
  test('spend never goes past the pool, and pays hosts into Earnings', async () => {
    const { db, data } = fakeDb({ 'rewardBudgetConfig/current': { firstMonthPoolCredits: 30000 }, 'hostEarnings/h': { pendingCreditsEquivalent: 1000 } });
    const budget = createRewardBudget({ db, FieldValue: { serverTimestamp: () => null } });
    const granted = await db.runTransaction(async (tx) => {
      const handle = await budget.read(tx, DAY), earnings = (await tx.get(db.doc('hostEarnings/h'))).data();
      const a = budget.spend(handle, 20000), b = budget.spend(handle, 20000);
      budget.payHost(tx, { hostUid: 'h', credits: a + b, reason: 'test', sourceId: 's1', earnings });
      budget.commit(tx, handle); return [a, b];
    });
    expect(granted).toEqual([20000, 10000]);
    expect(data.get('rewardBudgets/2026-12')).toMatchObject({ poolCredits: 30000, spentCredits: 30000 });
    expect(data.get('hostEarnings/h')).toMatchObject({ pendingCreditsEquivalent: 31000, rewardCreditsEquivalent: 30000 });
    expect(data.get('hostRewardPayouts/s1')).toMatchObject({ credits: 30000, reason: 'test' });
  });
});
