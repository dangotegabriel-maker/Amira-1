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
const createHostJourney = ({ db, FieldValue, HttpsError, now = () => Date.now(), notifications = null, rewardBudget = null, random = Math.random }) => {
  const fail = (code, message) => { throw new HttpsError(code, message); };
  const journeyRef = (uid) => db.doc(`hostJourney/${uid}`);
  const leagueId = (weekKey, key) => `${weekKey}_${key}`;
  const nameOf = (user) => (typeof (user?.username || user?.name) === 'string' ? String(user.username || user.name).slice(0, 40) : '');
  const photoOf = (user) => { const g = user?.hostProfile?.gallery; const p = Array.isArray(g) ? g.find((x) => typeof x === 'string' && /^https:\/\//.test(x)) : null; return p || ''; };
  const sameJson = (a, b) => JSON.stringify(a || null) === JSON.stringify(b || null);

  // Perks members can see (Spotlight, crown, flame) are mirrored onto the user doc
  // so discovery can show and boost them. Clients cannot write journeyPerks.
  const mirrorPerks = (tx, uid, user, state, nowMs) => {
    const perks = J.publicPerks(state, nowMs);
    if (!sameJson(perks, user?.journeyPerks)) tx.update(db.doc(`users/${uid}`), { journeyPerks: perks });
  };
  // The host's row in this week's league: same country and rank.
  const leagueWrite = (tx, uid, user, state, previousWeekHp) => {
    if (state.week.hp === previousWeekHp && state.leagueKey) return state;
    const key = state.leagueKey && state.leagueWeek === state.week.weekKey ? state.leagueKey : J.leagueKeyFor(user?.countryCode || user?.country_code, J.levelFor(state.hp));
    const id = leagueId(state.week.weekKey, key);
    tx.set(db.doc(`hostLeagues/${id}`), { weekKey: state.week.weekKey, leagueKey: key, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    tx.set(db.doc(`hostLeagues/${id}/members/${uid}`), { uid, hp: state.week.hp, name: nameOf(user), photo: photoOf(user), level: J.levelFor(state.hp), updatedAt: FieldValue.serverTimestamp() });
    return { ...state, leagueKey: key, leagueWeek: state.week.weekKey };
  };

  // Reads for cash rewards; call before any write in the transaction.
  const cashReads = async (tx, uid, cash, nowMs) => {
    if (!cash.length || !rewardBudget) return null;
    const [handle, earnings, ...payouts] = await Promise.all([rewardBudget.read(tx, nowMs), tx.get(db.doc(`hostEarnings/${uid}`)),
      ...cash.map((c) => tx.get(db.doc(`hostRewardPayouts/${uid}_${c.key}`)))]);
    return { handle, earnings: { ...(earnings.data() || {}) }, payouts };
  };
  // Pays what the pool allows. Anything the pool cannot cover becomes Spotlight time.
  const cashWrites = (tx, uid, cash, reads, state, nowMs) => {
    const paid = [];
    if (!reads) { cash.forEach(() => J.addSpotlight(state, 60, nowMs)); return paid; }
    cash.forEach((c, i) => {
      if (reads.payouts[i].exists) return;
      const granted = rewardBudget.spend(reads.handle, c.credits);
      if (granted > 0) {
        rewardBudget.payHost(tx, { hostUid: uid, credits: granted, reason: c.reason, sourceId: `${uid}_${c.key}`, earnings: reads.earnings });
        reads.earnings.pendingCreditsEquivalent = (reads.earnings.pendingCreditsEquivalent || 0) + granted;
        reads.earnings.rewardCreditsEquivalent = (reads.earnings.rewardCreditsEquivalent || 0) + granted;
      }
      if (granted < c.credits) J.addSpotlight(state, 60, nowMs);
      paid.push({ ...c, granted });
    });
    rewardBudget.commit(tx, reads.handle);
    return paid;
  };
  const cashNotices = (paid) => paid.filter((p) => p.granted > 0).map((p) => ({ type: 'host_reward', key: `cash_${p.key}`,
    title: `+${p.granted.toLocaleString('en-US')} bonus Credits`, body: p.reason.startsWith('weekly') ? 'Your weekly bonus is in Earnings.' : p.reason.startsWith('league') ? 'Your league prize is in Earnings.' : 'Your streak reward is in Earnings.' }));
  const send = async (uid, notices) => {
    if (!notifications) return;
    for (const n of notices) {
      try { await notifications.notify(uid, n.type, n.title, n.body, { key: n.key, screen: 'HostJourney' }); } catch (error) { console.warn('journey notice failed', uid, error?.message); }
    }
  };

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
      const [userDoc, journey, marker] = await Promise.all([tx.get(db.doc(`users/${hostUid}`)), tx.get(journeyRef(hostUid)), markerRef ? tx.get(markerRef) : null]);
      if (!isApprovedHost(userDoc.data())) return { applied: false };
      if (marker?.exists) return { applied: false, idempotent: true };
      const nowMs = now(), user = userDoc.data() || {};
      const settled = J.settleLastWeek(withOnlineFlush(J.normalize(journey.data(), nowMs), nowMs), nowMs);
      const weekHp = settled.state.week.hp;
      const applied = J.applyEvent(settled.state, event, nowMs);
      const cash = [...settled.cash, ...applied.cash];
      const reads = await cashReads(tx, hostUid, cash, nowMs);
      const state = applied.state;
      const paid = cashWrites(tx, hostUid, cash, reads, state, nowMs);
      save(tx, hostUid, leagueWrite(tx, hostUid, user, state, weekHp));
      mirrorPerks(tx, hostUid, user, state, nowMs);
      if (markerRef) tx.create(markerRef, { type: event.type, createdAt: FieldValue.serverTimestamp() });
      return { applied: true, hpGained: applied.hpGained, notices: [...applied.notices, ...cashNotices(paid)] };
    });
  };
  const recordAndNotify = async (hostUid, event, markerId) => {
    const result = await record(hostUid, event, markerId);
    if (result.notices?.length) await send(hostUid, result.notices);
    return result;
  };

  const host = async (tx, uid) => {
    if (!uid) fail('unauthenticated', 'Sign in required.');
    const user = await tx.get(db.doc(`users/${uid}`));
    if (!isApprovedHost(user.data())) fail('permission-denied', 'Host Journey is for approved hosts.');
    return user.data();
  };

  const dashboard = async (uid) => {
    const out = await db.runTransaction(async (tx) => {
      const user = await host(tx, uid), journey = await tx.get(journeyRef(uid)), nowMs = now();
      const settled = J.settleLastWeek(withOnlineFlush(J.normalize(journey.data(), nowMs), nowMs), nowMs);
      let state = settled.state;
      const reads = await cashReads(tx, uid, settled.cash, nowMs);
      let notices = [];
      if (!journey.exists && profileComplete(user)) { const r = J.applyEvent(state, { type: 'profile', complete: true }, nowMs); state = r.state; notices = r.notices; }
      const paid = cashWrites(tx, uid, settled.cash, reads, state, nowMs);
      save(tx, uid, state);
      mirrorPerks(tx, uid, user, state, nowMs);
      return { view: { ...J.describe(state, nowMs, user.hostProfile?.videoRateCredits), online: Boolean(state.onlineSinceMs) }, notices: [...notices, ...cashNotices(paid)] };
    });
    if (out.notices.length) await send(uid, out.notices);
    return out.view;
  };

  // Opens a chest the host has earned. Odds are the ones shown in the app.
  const openChest = async (uid, kind) => {
    if (!['daily', 'big', 'bonus'].includes(kind)) fail('invalid-argument', 'Choose a chest.');
    const out = await db.runTransaction(async (tx) => {
      const user = await host(tx, uid), journey = await tx.get(journeyRef(uid)), nowMs = now();
      const state0 = withOnlineFlush(J.normalize(journey.data(), nowMs), nowMs);
      if (!J.chestsAvailable(state0, nowMs).includes(kind)) fail('failed-precondition', kind === 'bonus' ? 'No bonus chest to open.' : 'Finish more daily tasks to open this chest.');
      const prize = J.rollChest(kind, random(), random());
      const want = prize.prize === 'credits' ? Math.min(prize.credits, J.chestCreditsRoom(state0, nowMs)) : 0;
      const sourceId = `${uid}_chest_${state0.today.dateKey}_${kind}${kind === 'bonus' ? `_${nowMs}` : ''}`;
      const [handle, earnings] = want > 0 && rewardBudget ? await Promise.all([rewardBudget.read(tx, nowMs), tx.get(db.doc(`hostEarnings/${uid}`))]) : [null, null];
      const granted = handle ? rewardBudget.spend(handle, want) : 0;
      const { state, result } = J.openChest(state0, kind, prize, granted, nowMs);
      if (granted > 0) { rewardBudget.payHost(tx, { hostUid: uid, credits: granted, reason: `chest_${kind}`, sourceId, earnings: earnings.data() }); rewardBudget.commit(tx, handle); }
      save(tx, uid, state);
      mirrorPerks(tx, uid, user, state, nowMs);
      return { result, chests: J.chestsAvailable(state, nowMs), shields: state.shields };
    });
    return out;
  };

  // This week's league for the host: same country and rank, ranked by HP earned this week.
  const league = async (uid) => {
    if (!uid) fail('unauthenticated', 'Sign in required.');
    const [userSnapshot, journey] = await Promise.all([db.doc(`users/${uid}`).get(), journeyRef(uid).get()]);
    if (!isApprovedHost(userSnapshot.data())) fail('permission-denied', 'Leagues are for approved hosts.');
    const nowMs = now(), state = J.normalize(journey.data(), nowMs), week = state.week.weekKey;
    const key = state.leagueKey && journey.data()?.leagueWeek === week ? state.leagueKey : J.leagueKeyFor(userSnapshot.data()?.countryCode || userSnapshot.data()?.country_code, J.levelFor(state.hp));
    const top = await db.collection(`hostLeagues/${leagueId(week, key)}/members`).orderBy('hp', 'desc').limit(50).get();
    const rows = top.docs.map((d, i) => ({ position: i + 1, uid: d.id, name: d.data().name || 'Host', photo: d.data().photo || '', hp: d.data().hp || 0, level: d.data().level || 1, me: d.id === uid }));
    const mine = rows.find((r) => r.me);
    const [country, rank] = key.split('_');
    return { weekKey: week, country, rank, rows, me: mine || { position: null, hp: state.week.hp }, prizes: J.LEAGUE_PRIZES, topSpotlight: J.LEAGUE_TOP_SPOTLIGHT,
      spotlightMinutes: J.LEAGUE_SPOTLIGHT_MINUTES, minHosts: J.LEAGUE_MIN_HOSTS, crownDays: J.CROWN_DAYS, endsAtMs: Date.parse(`${week}T00:00:00Z`) + 7 * 86400000 };
  };

  // Applies a server prize (league) to one host: Spotlight/crown time and Credits.
  const grantPrize = async (uid, { credits = 0, spotlightMinutes = 0, crownDays = 0, key, reason }) => {
    const out = await db.runTransaction(async (tx) => {
      const [userSnapshot, journey, marker] = await Promise.all([tx.get(db.doc(`users/${uid}`)), tx.get(journeyRef(uid)), tx.get(db.doc(`hostJourney/${uid}/applied/${key}`))]);
      if (marker.exists || !isApprovedHost(userSnapshot.data())) return { notices: [] };
      const nowMs = now(), settled = J.settleLastWeek(J.normalize(journey.data(), nowMs), nowMs), state = settled.state;
      const cash = [...settled.cash, ...(credits > 0 ? [{ credits, reason, key }] : [])];
      const reads = await cashReads(tx, uid, cash, nowMs);
      if (spotlightMinutes) J.addSpotlight(state, spotlightMinutes, nowMs);
      if (crownDays) state.crownUntilMs = Math.max(state.crownUntilMs, nowMs) + crownDays * 86400000;
      const paid = cashWrites(tx, uid, cash, reads, state, nowMs);
      save(tx, uid, state);
      mirrorPerks(tx, uid, userSnapshot.data(), state, nowMs);
      tx.create(db.doc(`hostJourney/${uid}/applied/${key}`), { type: 'prize', createdAt: FieldValue.serverTimestamp() });
      return { notices: cashNotices(paid) };
    });
    await send(uid, out.notices);
    return out;
  };

  // Monday job: pays last week's leagues and settles weekly bonuses for active hosts.
  const settleWeek = async () => {
    const nowMs = now(), lastWeek = J.weekKey(nowMs - 7 * 86400000);
    // Weekly bonus for every host who was active last week.
    const active = await db.collection('hostJourney').where('week.weekKey', '==', lastWeek).get();
    for (const doc of active.docs) {
      try { await dashboardQuiet(doc.id); } catch (error) { console.warn('weekly settle failed', doc.id, error?.message); }
    }
    const leagues = await db.collection('hostLeagues').where('weekKey', '==', lastWeek).get();
    let paidLeagues = 0;
    for (const doc of leagues.docs) {
      if (doc.data().settled) continue;
      const top = await db.collection(`hostLeagues/${doc.id}/members`).orderBy('hp', 'desc').limit(J.LEAGUE_TOP_SPOTLIGHT).get();
      const rows = top.docs.filter((d) => (d.data().hp || 0) > 0);
      if (rows.length >= J.LEAGUE_MIN_HOSTS) {
        for (let i = 0; i < rows.length; i += 1) {
          const uid = rows[i].id, credits = J.LEAGUE_PRIZES[i] || 0;
          await grantPrize(uid, { credits, spotlightMinutes: J.LEAGUE_SPOTLIGHT_MINUTES, crownDays: i < 3 ? J.CROWN_DAYS : 0, key: `league_${doc.id}`, reason: `league_place_${i + 1}` });
          if (!credits) await send(uid, [{ type: 'host_reward', key: `league_${doc.id}`, title: `Top ${J.LEAGUE_TOP_SPOTLIGHT} in your league!`, body: `You finished #${i + 1}. ${J.LEAGUE_SPOTLIGHT_MINUTES} minutes of Spotlight are on.` }]);
        }
      }
      await doc.ref.set({ settled: true, settledAt: FieldValue.serverTimestamp() }, { merge: true });
      paidLeagues += 1;
    }
    return { leagues: paidLeagues, hosts: active.size };
  };
  const dashboardQuiet = async (uid) => {
    const out = await db.runTransaction(async (tx) => {
      const [userSnapshot, journey] = await Promise.all([tx.get(db.doc(`users/${uid}`)), tx.get(journeyRef(uid))]);
      if (!isApprovedHost(userSnapshot.data())) return { notices: [] };
      const nowMs = now(), settled = J.settleLastWeek(J.normalize(journey.data(), nowMs), nowMs);
      const reads = await cashReads(tx, uid, settled.cash, nowMs);
      const paid = cashWrites(tx, uid, settled.cash, reads, settled.state, nowMs);
      save(tx, uid, settled.state);
      mirrorPerks(tx, uid, userSnapshot.data(), settled.state, nowMs);
      return { notices: cashNotices(paid) };
    });
    await send(uid, out.notices);
  };

  // Evening job: reminds hosts whose streak ends tonight, and hosts close to the top 3.
  const nudge = async () => {
    const nowMs = now(), yesterday = J.previousDateKey(J.dateKey(nowMs)), today = J.dateKey(nowMs);
    const ending = await db.collection('hostJourney').where('streak.lastActiveDateKey', '==', yesterday).get();
    let streaks = 0;
    for (const doc of ending.docs) {
      const count = doc.data().streak?.count || 0;
      if (count < 2) continue;
      await send(doc.id, [{ type: 'host_streak', key: today, title: `Your ${count}-day streak ends tonight`, body: 'Go online for an hour and answer one call, or stay online 3 hours, to keep it.' }]);
      streaks += 1;
    }
    const leagues = await db.collection('hostLeagues').where('weekKey', '==', J.weekKey(nowMs)).get();
    let gaps = 0;
    for (const doc of leagues.docs) {
      const top = await db.collection(`hostLeagues/${doc.id}/members`).orderBy('hp', 'desc').limit(6).get();
      if (top.size < J.LEAGUE_MIN_HOSTS) continue;
      const rows = top.docs.map((d) => ({ uid: d.id, hp: d.data().hp || 0 }));
      for (let i = 3; i < rows.length; i += 1) {
        const gap = rows[2].hp - rows[i].hp + 1;
        await send(rows[i].uid, [{ type: 'host_league', key: today, title: `${gap.toLocaleString('en-US')} HP to the top 3`, body: `You're #${i + 1} in your league. The top 3 win bonus Credits and a crown on Monday.` }]);
        gaps += 1;
      }
    }
    return { streaks, gaps };
  };

  const acknowledgeLevelUp = async (uid) => db.runTransaction(async (tx) => {
    await host(tx, uid);
    const journey = await tx.get(journeyRef(uid)), level = J.levelFor(journey.data()?.hp);
    if (journey.exists) tx.update(journeyRef(uid), { levelSeen: level, updatedAt: FieldValue.serverTimestamp() });
    return { levelSeen: level };
  });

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
    ? recordAndNotify(charge.creatorId, { type: 'income', credits: charge.credits, hostCredits: charge.hostShareCreditsEquivalent ?? charge.creatorNetCredits, memberUid: charge.consumerId, source: 'call' }, `charge_${id}`) : { applied: false });
  const fromGift = (id, gift) => (gift?.status === 'succeeded' && typeof gift.consumerUid === 'string'
    ? recordAndNotify(gift.hostUid, { type: 'income', credits: gift.priceCredits, memberUid: gift.consumerUid, source: 'gift' }, `gift_${id}`) : { applied: false });
  const fromCallHistory = (id, call) => (call?.status === 'ended'
    ? recordAndNotify(call.receiverId, { type: 'call', durationSeconds: call.durationSeconds, paidSeconds: call.paidDurationSeconds }, `call_${id}`) : { applied: false });
  const fromReview = (id, review) => (Number.isInteger(review?.rating) ? recordAndNotify(review.hostUid, { type: 'rating', rating: review.rating }, `review_${id}`) : { applied: false });
  const fromMessage = (conversationId, id, message) => (message && message.type !== 'gift' && typeof message.senderId === 'string'
    ? recordAndNotify(message.senderId, { type: 'reply' }, `message_${conversationId}_${id}`) : { applied: false });
  const fromStory = (uid, storyId) => recordAndNotify(uid, { type: 'story' }, storyId ? `story_${storyId}` : null);
  // A new follower counts once per member, even after an unfollow and follow again.
  const fromFollow = (followerUid, targetUid) => (followerUid !== targetUid ? recordAndNotify(targetUid, { type: 'follower' }, `follow_${followerUid}`) : { applied: false });

  return { record, dashboard, acknowledgeLevelUp, onUserWritten, openChest, league, settleWeek, nudge, grantPrize,
    fromCallCharge, fromGift, fromCallHistory, fromReview, fromMessage, fromStory, fromFollow };
};

module.exports = { createHostJourney, profileComplete };
