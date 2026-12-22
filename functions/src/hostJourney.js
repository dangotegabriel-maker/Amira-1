'use strict';
const J = require('./hostJourneyDomain');
const { isApprovedHost } = require('./accountRole');

const ID = /^[A-Za-z0-9_-]{1,128}$/;
const ONLINE = new Set(['online', 'busy']);
const profileComplete = (user) => {
  const gallery = Array.isArray(user?.hostProfile?.gallery) ? user.hostProfile.gallery.filter(Boolean) : [];
  const bio = typeof user?.hostProfile?.bio === 'string' ? user.hostProfile.bio : typeof user?.bio === 'string' ? user.bio : '';
  return gallery.length >= 3 && bio.trim().length > 0;
};

// Every write goes through the server: hosts cannot write hostJourney themselves.
const createHostJourney = ({ db, FieldValue, HttpsError, now = () => Date.now() }) => {
  const fail = (code, message) => { throw new HttpsError(code, message); };
  const journeyRef = (uid) => db.doc(`hostJourney/${uid}`);

  // Time online so far counts as soon as anything else happens, so a host who stays
  // online all day still sees the rings and tasks move.
  const withOnlineFlush = (state, nowMs) => {
    if (!state.onlineSinceMs || nowMs <= state.onlineSinceMs) return state;
    const { state: next } = J.applyEvent(state, { type: 'online', ms: nowMs - state.onlineSinceMs }, nowMs);
    return { ...next, onlineSinceMs: nowMs };
  };
  const save = (tx, uid, state) => tx.set(journeyRef(uid), { ...state, hostUid: uid, updatedAt: FieldValue.serverTimestamp() });

  // Applies one event to an approved host. markerId makes trigger retries safe.
  const record = async (hostUid, event, markerId) => {
    if (typeof hostUid !== 'string' || !ID.test(hostUid)) return { applied: false };
    const markerRef = markerId ? db.doc(`hostJourney/${hostUid}/applied/${markerId}`) : null;
    return db.runTransaction(async (tx) => {
      const [user, journey, marker] = await Promise.all([tx.get(db.doc(`users/${hostUid}`)), tx.get(journeyRef(hostUid)), markerRef ? tx.get(markerRef) : null]);
      if (!isApprovedHost(user.data())) return { applied: false };
      if (marker?.exists) return { applied: false, idempotent: true };
      const nowMs = now();
      const { state, hpGained } = J.applyEvent(withOnlineFlush(J.normalize(journey.data(), nowMs), nowMs), event, nowMs);
      save(tx, hostUid, state);
      if (markerRef) tx.create(markerRef, { type: event.type, createdAt: FieldValue.serverTimestamp() });
      return { applied: true, hpGained };
    });
  };

  const host = async (tx, uid) => {
    if (!uid) fail('unauthenticated', 'Sign in required.');
    const user = await tx.get(db.doc(`users/${uid}`));
    if (!isApprovedHost(user.data())) fail('permission-denied', 'Host Journey is for approved hosts.');
    return user.data();
  };

  const dashboard = async (uid) => db.runTransaction(async (tx) => {
    const user = await host(tx, uid), journey = await tx.get(journeyRef(uid)), nowMs = now();
    let state = withOnlineFlush(J.normalize(journey.data(), nowMs), nowMs);
    if (!journey.exists && profileComplete(user)) state = J.applyEvent(state, { type: 'profile', complete: true }, nowMs).state;
    save(tx, uid, state);
    return { ...J.describe(state, nowMs, user.hostProfile?.videoRateCredits), online: Boolean(state.onlineSinceMs) };
  });

  const acknowledgeLevelUp = async (uid) => db.runTransaction(async (tx) => {
    await host(tx, uid);
    const journey = await tx.get(journeyRef(uid)), level = J.levelFor(journey.data()?.hp);
    if (journey.exists) tx.update(journeyRef(uid), { levelSeen: level, updatedAt: FieldValue.serverTimestamp() });
    return { levelSeen: level };
  });

  // Hosts pick their own call rate inside the range of their rank.
  const setCallRate = async (uid, input = {}) => {
    if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some((k) => k !== 'rate')) fail('invalid-argument', 'Invalid rate request.');
    return db.runTransaction(async (tx) => {
      await host(tx, uid);
      const journey = await tx.get(journeyRef(uid)), level = J.levelFor(journey.data()?.hp), range = J.rateRange(level);
      if (!J.validRate(level, input.rate)) fail('invalid-argument', `Choose a rate from ${range.min.toLocaleString('en-US')} to ${range.max.toLocaleString('en-US')} Credits a minute, in steps of ${range.step}.`);
      tx.update(db.doc(`users/${uid}`), { 'hostProfile.videoRateCredits': input.rate });
      return { rate: input.rate, ...range };
    });
  };

  // Availability changes start and stop the online clock. Profile edits can finish
  // the first-week profile step.
  const onUserWritten = async (uid, before, after) => {
    if (!isApprovedHost(after)) return { applied: false };
    const wasOn = ONLINE.has(before?.hostStatus?.availability), isOn = ONLINE.has(after?.hostStatus?.availability);
    const profileNow = profileComplete(after) && !profileComplete(before);
    if (wasOn === isOn && !profileNow) return { applied: false };
    return db.runTransaction(async (tx) => {
      const journey = await tx.get(journeyRef(uid)), nowMs = now();
      let state = J.normalize(journey.data(), nowMs);
      if (wasOn && !isOn) { state = withOnlineFlush(state, nowMs); state.onlineSinceMs = null; }
      if (!wasOn && isOn && !state.onlineSinceMs) state.onlineSinceMs = nowMs;
      if (profileNow) state = J.applyEvent(state, { type: 'profile', complete: true }, nowMs).state;
      save(tx, uid, state);
      return { applied: true };
    });
  };

  // Trigger adapters. Each returns quietly when the document is not a host event.
  const fromCallCharge = (id, charge) => (charge?.type === 'video_call_increment' && typeof charge.consumerId === 'string'
    ? record(charge.creatorId, { type: 'income', credits: charge.credits, memberUid: charge.consumerId, source: 'call' }, `charge_${id}`) : { applied: false });
  const fromGift = (id, gift) => (gift?.status === 'succeeded' && typeof gift.consumerUid === 'string'
    ? record(gift.hostUid, { type: 'income', credits: gift.priceCredits, memberUid: gift.consumerUid, source: 'gift' }, `gift_${id}`) : { applied: false });
  const fromCallHistory = (id, call) => (call?.status === 'ended'
    ? record(call.receiverId, { type: 'call', durationSeconds: call.durationSeconds, paidSeconds: call.paidDurationSeconds }, `call_${id}`) : { applied: false });
  const fromReview = (id, review) => (review?.rating === 5 ? record(review.hostUid, { type: 'fiveStar' }, `review_${id}`) : { applied: false });
  const fromMessage = (conversationId, id, message) => (message && message.type !== 'gift' && typeof message.senderId === 'string'
    ? record(message.senderId, { type: 'reply' }, `message_${conversationId}_${id}`) : { applied: false });
  const fromStory = (uid, storyId) => record(uid, { type: 'story' }, storyId ? `story_${storyId}` : null);

  return { record, dashboard, acknowledgeLevelUp, setCallRate, onUserWritten, fromCallCharge, fromGift, fromCallHistory, fromReview, fromMessage, fromStory };
};

module.exports = { createHostJourney, profileComplete };
