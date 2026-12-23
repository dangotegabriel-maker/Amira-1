'use strict';
const J = require('./memberJourneyDomain');
const E = require('./economyDomain');
const L = require('./levelDomain');
const M = require('./messageEntitlements');
const { isConsumer } = require('./accountRole');

const ID = /^[A-Za-z0-9_-]{1,128}$/;
const NUDGE_BATCH = 20;
const GIFT_ID = /^[A-Za-z0-9_-]{1,64}$/;
const eligible = (user) => isConsumer(user) && user.isDemo !== true;
const profileComplete = (user) => Boolean(user?.profilePic) && typeof user?.bio === 'string' && user.bio.trim().length > 0;

// Every write goes through the server: members cannot write memberJourney themselves.
const createMemberJourney = ({ db, FieldValue, HttpsError, levels, now = () => Date.now() }) => {
  const fail = (code, message) => { throw new HttpsError(code, message); };
  const journeyRef = (uid) => db.doc(`memberJourney/${uid}`);
  const levelRef = (uid) => db.doc(`consumerLevels/${uid}`);

  // The first week starts when the account was made, so long-time members don't get one.
  const load = (journey, user, nowMs) => {
    const stored = journey.data();
    if (stored?.startedAtMs) return J.normalize(stored, nowMs);
    const created = M.millis(user?.createdAt);
    return J.normalize({ ...stored, startedAtMs: created > 0 ? Math.min(created, nowMs) : nowMs }, nowMs);
  };
  const save = (tx, uid, state) => tx.set(journeyRef(uid), { ...state, consumerUid: uid, updatedAt: FieldValue.serverTimestamp() });
  // XP sits beside purchased Credits on the level account, so refunds and purchases
  // never touch it and it never touches them.
  const addXp = (tx, uid, account, xp) => { if (xp > 0) tx.set(levelRef(uid), { consumerUid: uid, activityPoints: L.activityPoints(account) + xp }, { merge: true }); };

  // Applies one event to a member. markerId makes trigger retries safe.
  const record = async (uid, event, markerId) => {
    if (typeof uid !== 'string' || !ID.test(uid)) return { applied: false };
    const markerRef = db.doc(`memberJourney/${uid}/applied/${markerId}`);
    return db.runTransaction(async (tx) => {
      const [user, journey, account, marker] = await Promise.all([tx.get(db.doc(`users/${uid}`)), tx.get(journeyRef(uid)), tx.get(levelRef(uid)), tx.get(markerRef)]);
      if (!eligible(user.data())) return { applied: false };
      if (marker.exists) return { applied: false, idempotent: true };
      const nowMs = now(), { state, xpGained } = J.applyEvent(load(journey, user.data(), nowMs), event, nowMs);
      save(tx, uid, state); addXp(tx, uid, account.data(), xpGained);
      tx.create(markerRef, { type: event.type, createdAt: FieldValue.serverTimestamp() });
      return { applied: true, xpGained };
    });
  };

  // The daily check-in and the streak move together, inside the check-in transaction.
  // Reads first; `commit` writes once the check-in itself is written.
  const prepareCheckIn = async (tx, uid, user, checkIn, nowMs) => {
    const [journey, account] = await Promise.all([tx.get(journeyRef(uid)), tx.get(levelRef(uid))]);
    const state = J.seedStreak(load(journey, user, nowMs), checkIn, nowMs);
    const covered = J.coveredDays(state, J.dateKey(nowMs));
    return { coveredDays: covered, streak: { count: state.streak.count, shields: state.streak.shields - covered }, commit: () => {
      const { state: next, xpGained } = J.applyEvent(state, { type: 'checkIn' }, nowMs);
      save(tx, uid, next); addXp(tx, uid, account.data(), xpGained);
      return { count: next.streak.count, shields: next.streak.shields };
    } };
  };

  const dashboard = async (uid) => {
    if (!uid) fail('unauthenticated', 'Sign in required.');
    const state = await db.runTransaction(async (tx) => {
      const [user, journey, account, rewards, config] = await Promise.all([tx.get(db.doc(`users/${uid}`)), tx.get(journeyRef(uid)), tx.get(levelRef(uid)), tx.get(db.doc(`consumerRewards/${uid}`)), tx.get(db.doc('levelConfig/current'))]);
      if (!eligible(user.data())) fail('permission-denied', 'Journey is for members.');
      const nowMs = now(), seeded = J.seedStreak(load(journey, user.data(), nowMs), rewards.data()?.checkIn, nowMs);
      const { state: next, xpGained } = J.applyEvent(seeded, { type: 'profile', complete: profileComplete(user.data()) }, nowMs);
      if (next.levelSeen === null) next.levelSeen = L.deriveLevel(account.data(), L.policyOf(config.data()));
      save(tx, uid, next); addXp(tx, uid, account.data(), xpGained);
      return next;
    });
    const snapshot = await levels.snapshot(uid), config = await db.doc('levelConfig/current').get();
    return J.describe(state, now(), { level: snapshot, thresholds: [...L.policyOf(config.data()).thresholds], milestones: snapshot.milestones });
  };

  // Opens one gift (chest, medal, streak or first week). A second tap changes nothing.
  const claimGift = async (uid, input = {}) => {
    if (!uid) fail('unauthenticated', 'Sign in required.');
    const id = input?.id;
    if (typeof id !== 'string' || !GIFT_ID.test(id)) fail('invalid-argument', 'Invalid gift.');
    return db.runTransaction(async (tx) => {
      const claimRef = db.doc(`memberJourney/${uid}/claims/${id}`), rewardRef = db.doc(`consumerRewards/${uid}`);
      const [user, journey, claim, rewards] = await Promise.all([tx.get(db.doc(`users/${uid}`)), tx.get(journeyRef(uid)), tx.get(claimRef), tx.get(rewardRef)]);
      if (!eligible(user.data())) fail('permission-denied', 'Journey is for members.');
      if (claim.exists) return { id, reward: claim.data().reward, idempotent: true };
      const state = load(journey, user.data(), now()), gift = state.gifts.find((g) => g.id === id);
      if (!gift) fail('failed-precondition', 'This gift is not ready yet.');
      const reward = E.normalizeRewards(gift.reward), balances = E.addRewards(rewards.data(), reward), createdAt = FieldValue.serverTimestamp();
      state.gifts = state.gifts.filter((g) => g.id !== id);
      save(tx, uid, state);
      tx.set(rewardRef, { ...balances, updatedAt: createdAt }, { merge: true });
      tx.create(claimRef, { consumerUid: uid, title: gift.title, reward, createdAt });
      if (reward.freeMessages > 0) tx.create(db.doc(`consumerRewards/${uid}/messageTransactions/${M.eventId('member_journey', id)}`),
        M.transactionData({ uid, delta: reward.freeMessages, balance: balances.freeMessages, source: 'member_journey', sourceId: id, policyVersion: 'member-journey-v1', createdAt }));
      return { id, reward, balances, idempotent: false };
    });
  };

  const acknowledgeLevelUp = async (uid) => {
    if (!uid) fail('unauthenticated', 'Sign in required.');
    return db.runTransaction(async (tx) => {
      const [user, journey, account, config] = await Promise.all([tx.get(db.doc(`users/${uid}`)), tx.get(journeyRef(uid)), tx.get(levelRef(uid)), tx.get(db.doc('levelConfig/current'))]);
      if (!eligible(user.data())) fail('permission-denied', 'Journey is for members.');
      const levelSeen = L.deriveLevel(account.data(), L.policyOf(config.data()));
      if (journey.exists) tx.set(journeyRef(uid), { levelSeen, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
      return { levelSeen };
    });
  };

  // Evening job. Only members seen in the last few days: a longer gap has no streak left
  // to save, since at most two missed days can be covered.
  const nudge = async (notifications) => {
    const nowMs = now(), recent = Array.from({ length: J.MAX_SHIELDS + 2 }, (_, i) => J.dateKey(nowMs - i * J.DAY_MS));
    const found = await db.collection('memberJourney').where('streak.lastDateKey', 'in', recent).get();
    const due = found.docs.map((doc) => ({ uid: doc.id, notice: J.reminderFor(doc.data(), nowMs) })).filter((x) => x.notice);
    let sent = 0;
    const remind = async ({ uid, notice }) => {
      try {
        const user = await db.doc(`users/${uid}`).get();
        if (!eligible(user.data())) return;
        const result = await notifications.notify(uid, notice.type, notice.title, notice.body, { key: notice.key, screen: 'MemberJourney' });
        if (result.written) sent += 1;
      } catch (error) { console.warn('member reminder failed', uid, error?.message); }
    };
    for (let i = 0; i < due.length; i += NUDGE_BATCH) await Promise.all(due.slice(i, i + NUDGE_BATCH).map(remind));
    return { due: due.length, sent };
  };

  // Trigger adapters. Each returns quietly when the document is not a member event.
  const ACTIVITY = { VIEW_HOST_PROFILE: 'visit', SEND_ELIGIBLE_MESSAGE: 'message', QUICK_MATCH_CONNECTED: 'match' };
  // Evidence is stored twice (all-time and per day); only the all-time copy counts.
  const fromActivity = (uid, id, evidence) => (evidence?.period === 'all' && ACTIVITY[evidence.criterion]
    ? record(uid, { type: ACTIVITY[evidence.criterion] }, `activity_${id}`) : { applied: false });
  const fromCallHistory = (id, call) => (call?.status === 'ended' && call.durationSeconds > 0
    ? record(call.callerId, { type: 'talk', seconds: call.durationSeconds }, `call_${id}`) : { applied: false });
  const fromGift = (id, gift) => (gift?.status === 'succeeded' ? record(gift.consumerUid, { type: 'gift' }, `gift_${id}`) : { applied: false });
  const fromFollow = (uid, targetUid) => record(uid, { type: 'follow' }, `follow_${targetUid}`);

  return { record, prepareCheckIn, dashboard, claimGift, acknowledgeLevelUp, nudge, fromActivity, fromCallHistory, fromGift, fromFollow };
};

module.exports = { createMemberJourney, profileComplete };
