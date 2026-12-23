const J = require('../hostJourneyDomain');
const { createHostJourney } = require('../hostJourney');
const { createRewardBudget } = require('../rewardBudget');

class HttpsError extends Error { constructor(code, message) { super(message); this.code = code; } }
const T0 = Date.parse('2026-12-21T08:00:00Z'); // a Monday
const H = J.HOUR_MS, D = J.DAY_MS;
const OLD = T0 - 30 * D; // past the first-week quest
const apply = (state, events, at = T0) => events.reduce((s, e) => J.applyEvent(s, e, at).state, state);
const activeDay = (state, at) => J.applyEvent(state, { type: 'online', ms: 3 * H }, at);

describe('streak shields and rewards', () => {
  test('a shield covers a missed day; without one the streak resets', () => {
    let s = { startedAtMs: OLD, hp: 2000 }; // Level 4 gets a weekly shield
    s = activeDay(s, T0).state;
    s = activeDay(s, T0 + D).state;
    expect(J.normalize(s, T0 + D).shields).toBe(1);
    const kept = J.normalize(s, T0 + 3 * D); // Wednesday missed
    expect(kept.streak.count).toBe(2);
    expect(kept.shields).toBe(0);
    expect(kept.streak.shieldedDays).toEqual([J.dateKey(T0 + 2 * D)]);
    const lost = J.normalize({ ...s, shields: 0, shieldWeek: J.weekKey(T0) }, T0 + 3 * D);
    expect(lost.streak.count).toBe(0);
  });
  test('day 7 gives a bonus chest, day 14 Spotlight and day 30 Credits', () => {
    let s = { startedAtMs: OLD }, cash = [];
    for (let i = 0; i < 30; i += 1) { const r = activeDay(s, T0 + i * D); s = r.state; cash = cash.concat(r.cash); }
    expect(s.streak.count).toBe(30);
    expect(s.bonusChests).toBe(1);
    expect(s.spotlightUntilMs).toBeGreaterThan(T0 + 13 * D);
    expect(cash).toEqual([{ credits: 20000, reason: 'streak_day_30', key: `streak_${J.dateKey(T0 + 29 * D)}_30` }]);
  });
});

describe('weekly challenges and bonus', () => {
  test('gifts from different members give Spotlight, followers give HP', () => {
    const gifts = Array.from({ length: 5 }, (_, i) => ({ type: 'income', credits: 1000, memberUid: `m${i}`, source: 'gift' }));
    let s = apply({ startedAtMs: OLD }, [...gifts, gifts[0]]);
    expect(s.week.giftMembers).toHaveLength(5);
    expect(s.week.challenges).toContain('gifts5');
    expect(s.spotlightUntilMs).toBe(T0 + 60 * 60000);
    const hp = s.hp;
    s = apply(s, Array.from({ length: 10 }, () => ({ type: 'follower' })));
    expect(s.hp).toBe(hp + 50);
  });
  test('bonus is the medal percent of host call earnings, +1% from Level 8 and +1% for a 4.7 rating', () => {
    const week = { medals: ['bronze', 'silver'], hostCallCredits: 100000, ratingSum: 24, ratingCount: 5, challenges: [] };
    expect(J.weeklyBonus(week, 3)).toMatchObject({ percent: 5, credits: 5000, medal: 'silver', ratingOk: true });
    expect(J.weeklyBonus(week, 8).percent).toBe(6);
    expect(J.weeklyBonus({ ...week, medals: [] }, 12)).toMatchObject({ percent: 0, credits: 0 });
  });
  test('last week settles once on rollover, with a trophy when everything is done', () => {
    let s = apply({ startedAtMs: OLD }, [
      { type: 'call', durationSeconds: 3700, paidSeconds: 3700 },
      { type: 'income', credits: 50000, hostCredits: 40000, memberUid: 'm', source: 'call' },
      ...Array.from({ length: 5 }, (_, i) => ({ type: 'income', credits: 100, memberUid: `g${i}`, source: 'gift' })),
      ...Array.from({ length: 10 }, () => ({ type: 'follower' })),
      ...Array.from({ length: 3 }, () => ({ type: 'rating', rating: 5 })),
    ]);
    const first = J.settleLastWeek(s, T0 + 7 * D);
    expect(first.cash).toEqual([{ credits: 1200, reason: 'weekly_bonus_3pct', key: `week_${J.weekKey(T0)}` }]);
    expect(first.state.lifetime.trophies).toBe(1);
    expect(first.state.bonusChests).toBe(1);
    expect(J.settleLastWeek(first.state, T0 + 7 * D).cash).toEqual([]);
  });
});

describe('chests, double HP and notices', () => {
  test('daily chest at 3 tasks, big chest at 5, odds pick the prize', () => {
    const s = { startedAtMs: OLD, today: { dateKey: J.dateKey(T0), done: ['a', 'b', 'c'] } };
    expect(J.chestsAvailable(s, T0)).toEqual(['daily']);
    expect(J.rollChest('daily', 0.1, 0.5)).toEqual({ prize: 'credits', credits: 1300 });
    expect(J.rollChest('daily', 0.6)).toEqual({ prize: 'spotlight', minutes: 30 });
    expect(J.rollChest('daily', 0.9)).toEqual({ prize: 'shield', minutes: null });
    expect(J.rollChest('daily', 0.99)).toEqual({ prize: 'doubleHp', minutes: 60 });
    const opened = J.openChest(s, 'daily', { prize: 'credits', credits: 1300 }, 0, T0);
    expect(opened.result).toEqual({ prize: 'spotlight', minutes: 30, fallback: true });
    expect(J.chestsAvailable(opened.state, T0)).toEqual([]);
    Object.values(J.CHEST_ODDS).forEach((table) => expect(table.reduce((a, p) => a + p.chance, 0)).toBe(100));
  });
  test('double HP doubles what is earned while it lasts', () => {
    const s = { startedAtMs: OLD, doubleHpUntilMs: T0 + H };
    expect(J.applyEvent(s, { type: 'story' }, T0).hpGained).toBe(20);
    expect(J.applyEvent(s, { type: 'story' }, T0 + 2 * H).hpGained).toBe(10);
  });
  test('medals, near-level and level-up create notices', () => {
    const near = J.applyEvent({ startedAtMs: OLD, hp: 250 }, { type: 'story' }, T0);
    expect(near.notices.map((n) => n.key)).toEqual(['near_2']);
    expect(J.applyEvent(near.state, { type: 'story' }, T0).notices).toEqual([]);
    const up = J.applyEvent({ startedAtMs: OLD, hp: 295 }, { type: 'story' }, T0);
    expect(up.notices[0]).toMatchObject({ type: 'host_reward', key: 'level_2' });
    const medal = J.applyEvent({ startedAtMs: OLD }, { type: 'call', durationSeconds: 3600, paidSeconds: 3600 }, T0);
    expect(medal.notices.find((n) => n.type === 'host_medal')).toMatchObject({ key: `${J.weekKey(T0)}_bronze` });
  });
  test('achievements count lifetime progress in steps', () => {
    const s = J.normalize({ startedAtMs: OLD, lifetime: { answeredCalls: 120, paidSeconds: 6000 * 60 }, streak: { best: 8 } }, T0);
    const a = Object.fromEntries(J.achievementsFor(s).map((x) => [x.id, x]));
    expect(a.calls).toMatchObject({ value: 120, reached: 2, next: 1000 });
    expect(a.minutes).toMatchObject({ value: 6000, reached: 2, next: 10000 });
    expect(a.streak.reached).toBe(1);
  });
});

describe('service: chests, cash, leagues', () => {
  const setup = ({ users, rolls = [0.1, 0.5] } = {}) => {
    const data = new Map(Object.entries(users || {
      h: { hostStatus: { isApproved: true }, countryCode: 'GH', username: 'Ama', hostProfile: { videoRateCredits: 2500 } },
    }).map(([id, v]) => [`users/${id}`, v]));
    let clock = T0;
    const query = (prefix, filters = [], order = null, max = Infinity) => ({
      where: (field, op, value) => query(prefix, [...filters, [field, value]], order, max),
      orderBy: (field) => query(prefix, filters, field, max),
      limit: (n) => query(prefix, filters, order, n),
      get: async () => {
        const pick = (obj, field) => field.split('.').reduce((o, k) => o?.[k], obj);
        let docs = [...data.keys()].filter((k) => k.startsWith(`${prefix}/`) && k.split('/').length === prefix.split('/').length + 1).map(snap)
          .filter((d) => filters.every(([f, v]) => pick(d.data(), f) === v));
        if (order) docs.sort((a, b) => (b.data()[order] || 0) - (a.data()[order] || 0));
        docs = docs.slice(0, max);
        return { docs, size: docs.length };
      },
    });
    const snap = (path) => ({ id: path.split('/').pop(), exists: data.has(path), data: () => data.get(path), ref: ref(path) });
    const ref = (path) => ({ path, get: async () => snap(path), set: async (v, o) => data.set(path, o?.merge ? { ...data.get(path), ...v } : v) });
    const db = { doc: ref, collection: (path) => query(path), runTransaction: async (work) => {
      const writes = [];
      const tx = { get: async (r) => snap(r.path),
        set: (r, value, o) => writes.push(() => data.set(r.path, o?.merge ? { ...data.get(r.path), ...value } : value)),
        create: (r, value) => writes.push(() => { if (data.has(r.path)) throw new Error('exists'); data.set(r.path, value); }),
        update: (r, value) => writes.push(() => data.set(r.path, { ...data.get(r.path), ...value })) };
      const result = await work(tx); writes.forEach((w) => w()); return result;
    } };
    const FieldValue = { serverTimestamp: () => null };
    const sent = [];
    const notifications = { notify: async (...args) => { sent.push(args); return { written: true }; } };
    let i = 0;
    const service = createHostJourney({ db, HttpsError, FieldValue, now: () => clock, notifications, rewardBudget: createRewardBudget({ db, FieldValue }), random: () => rolls[i++ % rolls.length] });
    return { data, service, sent, tick: (ms) => { clock += ms; } };
  };

  test('a chest pays Credits from the reward pool into Earnings, once a day', async () => {
    const { data, service } = setup();
    data.set('hostJourney/h', { startedAtMs: OLD, today: { dateKey: J.dateKey(T0), done: ['a', 'b', 'c'] } });
    const out = await service.openChest('h', 'daily');
    expect(out.result).toEqual({ prize: 'credits', credits: 1300 });
    expect(data.get('hostEarnings/h')).toMatchObject({ pendingCreditsEquivalent: 1300, rewardCreditsEquivalent: 1300 });
    expect(data.get(`rewardBudgets/${new Date(T0).toISOString().slice(0, 7)}`)).toMatchObject({ poolCredits: 1000000, spentCredits: 1300 });
    await expect(service.openChest('h', 'daily')).rejects.toMatchObject({ code: 'failed-precondition' });
  });
  test('Spotlight from a chest shows on the user doc for discovery', async () => {
    const { data, service } = setup({ rolls: [0.6] });
    data.set('hostJourney/h', { startedAtMs: OLD, today: { dateKey: J.dateKey(T0), done: ['a', 'b', 'c'] } });
    await service.openChest('h', 'daily');
    expect(data.get('users/h').journeyPerks).toMatchObject({ spotlightUntilMs: T0 + 30 * 60000, flame: false });
  });
  test('events keep the league row up to date and medals send a notice', async () => {
    const { data, service, sent } = setup();
    data.set('hostJourney/h', { startedAtMs: OLD });
    await service.fromCallHistory('c1', { status: 'ended', receiverId: 'h', durationSeconds: 3600, paidDurationSeconds: 3600 });
    const id = `${J.weekKey(T0)}_GH_RISING`;
    expect(data.get(`hostLeagues/${id}`)).toMatchObject({ weekKey: J.weekKey(T0), leagueKey: 'GH_RISING' });
    expect(data.get(`hostLeagues/${id}/members/h`)).toMatchObject({ hp: 50, name: 'Ama' });
    expect(sent.map((s) => s[1])).toContain('host_medal');
    const board = await service.league('h');
    expect(board).toMatchObject({ country: 'GH', rank: 'RISING', me: { position: 1, hp: 50 } });
  });
  test('Monday settle pays league prizes when 5+ hosts took part, and weekly bonuses', async () => {
    const hosts = Object.fromEntries(['a', 'b', 'c', 'd', 'e'].map((u) => [u, { hostStatus: { isApproved: true }, countryCode: 'GH' }]));
    const { data, service, tick } = setup({ users: hosts });
    const week = J.weekKey(T0), id = `${week}_GH_RISING`;
    data.set(`hostLeagues/${id}`, { weekKey: week, leagueKey: 'GH_RISING' });
    Object.keys(hosts).forEach((u, i) => {
      data.set(`hostLeagues/${id}/members/${u}`, { hp: 100 - i * 10 });
      data.set(`hostJourney/${u}`, { startedAtMs: OLD, week: { weekKey: week, medals: ['bronze'], hostCallCredits: 50000 } });
    });
    tick(7 * D);
    const result = await service.settleWeek();
    expect(result).toEqual({ leagues: 1, hosts: 5 });
    expect(data.get('hostRewardPayouts/a_league_' + id)).toMatchObject({ credits: 10000 });
    expect(data.get('hostRewardPayouts/c_league_' + id)).toMatchObject({ credits: 3000 });
    expect(data.get('hostJourney/a').crownUntilMs).toBe(T0 + 14 * D);
    expect(data.get('hostJourney/e').spotlightUntilMs).toBe(T0 + 7 * D + 60 * 60000);
    expect(data.get(`hostRewardPayouts/a_week_${week}`)).toMatchObject({ credits: 1000 });
    expect(data.get('hostEarnings/a').pendingCreditsEquivalent).toBe(11000);
    await service.settleWeek();
    expect(data.get('hostEarnings/a').pendingCreditsEquivalent).toBe(11000);
  });
  test('evening reminder goes to hosts whose streak ends tonight', async () => {
    const { data, service, sent, tick } = setup();
    tick(10 * H); // 18:00 UTC
    data.set('hostJourney/h', { startedAtMs: OLD, streak: { count: 4, lastActiveDateKey: J.dateKey(T0 - D) } });
    expect(await service.nudge()).toEqual({ streaks: 1, gaps: 0 });
    expect(sent[0].slice(0, 3)).toEqual(['h', 'host_streak', 'Your 4-day streak ends tonight']);
  });
});
