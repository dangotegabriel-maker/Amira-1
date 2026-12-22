const J = require('../hostJourneyDomain');
const { createHostJourney } = require('../hostJourney');

class HttpsError extends Error { constructor(code, message) { super(message); this.code = code; } }
const T0 = Date.parse('2026-12-21T08:00:00Z'); // a Monday
const H = J.HOUR_MS, D = J.DAY_MS;
const apply = (state, events, at = T0) => events.reduce((s, e) => J.applyEvent(s, e, at).state, state);

describe('levels and ranks', () => {
  test('HP maps to 12 levels and 4 ranks with a rate range each', () => {
    expect(J.levelFor(0)).toBe(1);
    expect(J.levelFor(1599)).toBe(3);
    expect(J.levelFor(1600)).toBe(4);
    expect(J.levelFor(7500)).toBe(7);
    expect(J.levelFor(1e9)).toBe(12);
    expect(J.rateRange(1)).toEqual({ min: 1000, max: 2500, step: 100 });
    expect(J.rateRange(5)).toEqual({ min: 1500, max: 5000, step: 100 });
    expect(J.rateRange(8)).toEqual({ min: 2000, max: 7500, step: 100 });
    expect(J.rateRange(12)).toEqual({ min: 2500, max: 10000, step: 100 });
  });
  test('rates must sit inside the rank range in steps of 100', () => {
    expect(J.validRate(1, 2500)).toBe(true);
    expect(J.validRate(1, 2600)).toBe(false);
    expect(J.validRate(4, 5000)).toBe(true);
    expect(J.validRate(4, 1450)).toBe(false);
    expect(J.validRate(4, 2550)).toBe(false);
    expect(J.clampRate(1, 9000)).toBe(2500);
  });
});

describe('Host Points', () => {
  test('income gives 1 HP per 1,000 Credits, capped at 200 HP per member per day', () => {
    let s = apply({ startedAtMs: T0 - 30 * D }, [{ type: 'income', credits: 2500, memberUid: 'a', source: 'call' }, { type: 'income', credits: 600, memberUid: 'a', source: 'call' }]);
    expect(s.hp).toBe(3);
    s = apply(s, [{ type: 'income', credits: 500000, memberUid: 'a', source: 'gift' }]);
    expect(s.hp).toBe(200);
    s = apply(s, [{ type: 'income', credits: 5000, memberUid: 'b', source: 'call' }]);
    expect(s.hp).toBe(205);
    // A new day lifts the cap again.
    s = apply(s, [{ type: 'income', credits: 10000, memberUid: 'a', source: 'call' }], T0 + D);
    expect(s.hp).toBe(215);
  });
  test('online time gives 10 HP an hour up to 6 hours, and the 2-hour task pays once', () => {
    let s = apply({ startedAtMs: T0 - 30 * D }, [{ type: 'online', ms: 90 * 60000 }]);
    expect(s.hp).toBe(10);
    s = apply(s, [{ type: 'online', ms: 40 * 60000 }]);
    expect(s.today.done).toContain('online2h');
    expect(s.hp).toBe(20 + 20); // 2 hours + task
    s = apply(s, [{ type: 'online', ms: 10 * H }]);
    expect(s.hp).toBe(60 + 20);
  });
  test('daily tasks pay when they cross their target, five-star HP is capped', () => {
    const calls = Array.from({ length: 3 }, () => ({ type: 'call', durationSeconds: 120, paidSeconds: 60 }));
    const replies = Array.from({ length: 10 }, () => ({ type: 'reply' }));
    let s = apply({ startedAtMs: T0 - 30 * D }, [...calls, ...replies, { type: 'story' }, { type: 'fiveStar' }, { type: 'fiveStar' }]);
    expect(s.today.done.sort()).toEqual(['answer3', 'fiveStar2', 'reply10', 'story1']);
    expect(s.hp).toBe(30 + 15 + 10 + 25 + 40);
    s = apply(s, Array.from({ length: 6 }, () => ({ type: 'fiveStar' })));
    expect(s.hp).toBe(30 + 15 + 10 + 25 + 100);
  });
  test('a call under a minute is not an answered call', () => {
    const s = apply(null, [{ type: 'call', durationSeconds: 40, paidSeconds: 0 }]);
    expect(s.today.answeredCalls).toBe(0);
  });
});

describe('weekly medals and streak', () => {
  test('paid call minutes earn bronze, silver and gold once a week', () => {
    let s = apply({ startedAtMs: T0 - 30 * D }, [{ type: 'call', durationSeconds: 9000, paidSeconds: 150 * 60 }]);
    expect(s.week.medals).toEqual(['bronze', 'silver']);
    s = apply(s, [{ type: 'call', durationSeconds: 9000, paidSeconds: 150 * 60 }], T0 + 2 * D);
    expect(s.week.medals).toEqual(['bronze', 'silver', 'gold']);
    s = apply(s, [{ type: 'call', durationSeconds: 60, paidSeconds: 60 }], T0 + 7 * D);
    expect(s.week).toMatchObject({ paidCallSeconds: 60, medals: [] });
  });
  test('active days build a streak with milestone HP, and a missed day resets it', () => {
    const active = [{ type: 'online', ms: H }, { type: 'call', durationSeconds: 60, paidSeconds: 60 }];
    let s = { startedAtMs: T0 - 30 * D };
    for (let day = 0; day < 3; day += 1) s = apply(s, active, T0 + day * D);
    expect(s.streak.count).toBe(3);
    expect(s.streak.rewarded).toEqual([3]);
    s = apply(s, active, T0 + 5 * D);
    expect(s.streak.count).toBe(1);
    // Three hours online alone also counts.
    s = apply(s, [{ type: 'online', ms: 3 * H }], T0 + 6 * D);
    expect(s.streak.count).toBe(2);
  });
});

describe('first week', () => {
  test('steps pay HP once and 5 active days lift the host to Level 3', () => {
    const active = [{ type: 'online', ms: H }, { type: 'call', durationSeconds: 60, paidSeconds: 60 }];
    let s = apply({ startedAtMs: T0 }, [{ type: 'profile', complete: true }, { type: 'profile', complete: true }]);
    expect(s.firstWeek.done).toEqual(['profile']);
    for (let day = 0; day < 5; day += 1) s = apply(s, active, T0 + day * D);
    expect(s.firstWeek.done).toEqual(expect.arrayContaining(['profile', 'online1h', 'firstCall', 'activeDays5']));
    expect(J.levelFor(s.hp)).toBeGreaterThanOrEqual(3);
  });
  test('the quest closes after 7 days', () => {
    const s = apply({ startedAtMs: T0 - 8 * D }, [{ type: 'story' }]);
    expect(s.firstWeek.done).toEqual([]);
    expect(J.describe(s, T0).firstWeek).toBeNull();
  });
});

describe('describe', () => {
  test('shows progress, the road, the rate range and a pending level-up', () => {
    const view = J.describe({ hp: 1700, levelSeen: 3, startedAtMs: T0 - 30 * D }, T0, 2500);
    expect(view).toMatchObject({ level: 4, hpToNext: 1300, rank: { name: 'Star' }, rate: { current: 2500, min: 1500, max: 5000 } });
    expect(view.road).toHaveLength(12);
    expect(view.levelUp).toMatchObject({ from: 3, to: 4 });
    expect(view.today.tasks).toHaveLength(5);
    expect(view.streak.days).toHaveLength(7);
  });
});

describe('service', () => {
  const setup = (users = { h: { hostStatus: { isApproved: true }, hostProfile: { videoRateCredits: 2500 } }, c: {} }) => {
    const data = new Map(Object.entries(users).map(([id, v]) => [`users/${id}`, v]));
    let clock = T0;
    const snap = (path) => ({ exists: data.has(path), data: () => data.get(path) });
    const db = { doc: (path) => ({ path }), runTransaction: async (work) => {
      const writes = [];
      const tx = { get: async (ref) => snap(ref.path),
        set: (ref, value) => writes.push(() => data.set(ref.path, value)),
        create: (ref, value) => writes.push(() => { if (data.has(ref.path)) throw new Error('exists'); data.set(ref.path, value); }),
        update: (ref, value) => writes.push(() => data.set(ref.path, { ...data.get(ref.path), ...value })) };
      const result = await work(tx); writes.forEach((w) => w()); return result;
    } };
    const service = createHostJourney({ db, HttpsError, FieldValue: { serverTimestamp: () => null }, now: () => clock });
    return { data, service, tick: (ms) => { clock += ms; } };
  };
  test('a trigger applies once even when delivered twice, and only for hosts', async () => {
    const { data, service } = setup();
    const charge = { type: 'video_call_increment', consumerId: 'c', creatorId: 'h', credits: 5000 };
    await service.fromCallCharge('t1', charge);
    await service.fromCallCharge('t1', charge);
    expect(data.get('hostJourney/h').hp).toBe(5);
    expect(await service.fromCallCharge('t2', { ...charge, creatorId: 'c' })).toEqual({ applied: false });
  });
  test('availability starts and stops the online clock', async () => {
    const { data, service, tick } = setup();
    const host = data.get('users/h');
    await service.onUserWritten('h', { ...host, hostStatus: { isApproved: true, availability: 'offline' } }, { ...host, hostStatus: { isApproved: true, availability: 'online' } });
    tick(2 * H);
    await service.onUserWritten('h', { ...host, hostStatus: { isApproved: true, availability: 'online' } }, { ...host, hostStatus: { isApproved: true, availability: 'offline' } });
    const j = data.get('hostJourney/h');
    expect(j.today.onlineMs).toBe(2 * H);
    expect(j.onlineSinceMs).toBeNull();
    expect(j.today.done).toContain('online2h');
  });
  test('hosts set a rate inside their rank only; members cannot', async () => {
    const { data, service } = setup();
    await expect(service.setCallRate('h', { rate: 5000 })).rejects.toMatchObject({ code: 'invalid-argument' });
    await expect(service.setCallRate('h', { rate: 1200 })).resolves.toMatchObject({ rate: 1200, max: 2500 });
    expect(data.get('users/h')['hostProfile.videoRateCredits']).toBe(1200);
    await expect(service.setCallRate('c', { rate: 1200 })).rejects.toMatchObject({ code: 'permission-denied' });
    data.set('hostJourney/h', { hp: 1600 });
    await expect(service.setCallRate('h', { rate: 5000 })).resolves.toMatchObject({ rate: 5000 });
  });
  test('dashboard and level-up acknowledgement', async () => {
    const { data, service } = setup();
    data.set('hostJourney/h', { hp: 3000, levelSeen: 4, startedAtMs: T0 - 30 * D });
    const view = await service.dashboard('h');
    expect(view).toMatchObject({ level: 5, levelUp: { from: 4, to: 5 } });
    await service.acknowledgeLevelUp('h');
    expect((await service.dashboard('h')).levelUp).toBeNull();
    await expect(service.dashboard('c')).rejects.toMatchObject({ code: 'permission-denied' });
  });
});
