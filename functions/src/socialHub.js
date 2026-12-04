'use strict';
// Contacts, notices, gift history and account requests.
// Every read is server-side so private follow edges, gift records and
// block state never reach a client directly. Projections expose only the
// minimal public identity (uid, username, first public photo).
const {isApprovedHost} = require('./accountRole');
const {publicPhotos} = require('./hostDiscoveryDomain');

const CONTACT_TABS = ['following', 'fans', 'friends', 'close'];
const WARMTH_SOURCE_LIMIT = 200;
const CLOSE_FRIEND_WARMTH = 20;
const DAY_MS = 24 * 60 * 60 * 1000;
const CONTACT_LIMIT = 200;
const GIFT_DIRECTIONS = ['sent', 'received'];
const GIFT_LIMIT = 50;
const TOP_GIFTER_SOURCE_LIMIT = 500;
const TOP_GIFTER_LIMIT = 20;
const DELETION_REASON_MAX = 500;

const validId = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value);
const identity = (uid, profile) => ({uid, username: typeof profile?.username === 'string' ? profile.username : '', profilePic: publicPhotos(profile || {})[0] || ''});
const toMs = value => (typeof value?.toMillis === 'function' ? value.toMillis() : Number.isFinite(value) ? value : 0);

// Pure: merge follow edges into one contact row per counterpart.
const buildContacts = ({tab, followingIds = [], fanIds = [], friendIds = [], timestamps = {}}) => {
  const following = new Set(followingIds), fans = new Set(fanIds), friends = new Set(friendIds);
  const source = tab === 'following' ? following : tab === 'fans' ? fans : friends;
  return [...source].map(uid => ({uid, youFollow: following.has(uid), followsYou: fans.has(uid), isFriend: friends.has(uid), sinceMs: timestamps[uid] || 0}))
    .sort((a, b) => b.sinceMs - a.sinceMs || a.uid.localeCompare(b.uid));
};

// Pure: how warm each friendship is, 0 to 100, from recent shared activity.
// Connected calls count most, then gifts either way, then a recent chat.
const warmthScores = ({uid, friendIds = [], calls = [], gifts = [], conversations = [], nowMs = Date.now()}) => {
  const friends = new Set(friendIds), tally = new Map(friendIds.map(id => [id, {calls: 0, gifts: 0, chat: 0}]));
  const other = ids => (Array.isArray(ids) ? ids : []).find(id => id !== uid);
  calls.forEach(call => { const id = other(call.participantIds); if (friends.has(id) && call.connectedAtMs) tally.get(id).calls += 1; });
  gifts.forEach(gift => { if (gift.status !== 'succeeded') return; const id = gift.consumerUid === uid ? gift.hostUid : gift.consumerUid; if (friends.has(id)) tally.get(id).gifts += 1; });
  conversations.forEach(conversation => { const id = other(conversation.participantIds); if (!friends.has(id)) return;
    const age = nowMs - toMs(conversation.lastMessageAt); tally.get(id).chat = age <= 7 * DAY_MS ? 15 : age <= 30 * DAY_MS ? 5 : 0; });
  return Object.fromEntries([...tally].map(([id, t]) => [id, Math.min(100, Math.min(50, t.calls * 10) + Math.min(35, t.gifts * 5) + t.chat)]));
};

// Pure: sum gift value per sender for a host's supporter board.
const rankGifters = (records, limit = TOP_GIFTER_LIMIT) => {
  const totals = new Map();
  records.forEach(record => {
    if (record?.status !== 'succeeded' || !validId(record.consumerUid) || !Number.isSafeInteger(record.priceCredits) || record.priceCredits <= 0) return;
    const current = totals.get(record.consumerUid) || {uid: record.consumerUid, totalCredits: 0, giftCount: 0};
    current.totalCredits += record.priceCredits; current.giftCount += 1;
    totals.set(record.consumerUid, current);
  });
  return [...totals.values()].sort((a, b) => b.totalCredits - a.totalCredits || b.giftCount - a.giftCount || a.uid.localeCompare(b.uid)).slice(0, limit);
};

const createSocialHub = ({db, FieldValue, HttpsError}) => {
  const fail = (code, message) => { throw new HttpsError(code, message); };
  const requireInput = (input, keys) => {
    if (input === undefined || input === null) return {};
    if (typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some(key => !keys.includes(key))) fail('invalid-argument', 'Invalid request.');
    return input;
  };
  const profile = async uid => { const snap = await db.doc(`users/${uid}`).get(); return snap.exists && snap.data().isDemo !== true ? snap.data() : null; };
  const blockedSet = async uid => {
    const [mine, theirs] = await Promise.all([
      db.collection(`users/${uid}/blocked`).limit(CONTACT_LIMIT).get(),
      db.collectionGroup('blocked').where('blockedUid', '==', uid).limit(CONTACT_LIMIT).get(),
    ]);
    const ids = new Set(mine.docs.map(doc => doc.id));
    theirs.docs.forEach(doc => { const owner = doc.ref.path.split('/')[1]; if (owner) ids.add(owner); });
    return ids;
  };
  const projectAll = async (uids, blocked) => {
    const unique = [...new Set(uids)].filter(uid => validId(uid) && !blocked.has(uid));
    const profiles = await Promise.all(unique.map(async uid => [uid, await profile(uid)]));
    return new Map(profiles.filter(([, value]) => value).map(([uid, value]) => [uid, identity(uid, value)]));
  };
  const requireUser = async uid => { if (!validId(uid)) fail('unauthenticated', 'Sign in required.'); const me = await profile(uid); if (!me) fail('not-found', 'Profile unavailable.'); return me; };

  const listContacts = async (uid, input) => {
    const {tab = 'following'} = requireInput(input, ['tab']);
    if (!CONTACT_TABS.includes(tab)) fail('invalid-argument', 'Choose Following, Fans, Friends or Close friends.');
    const me = await requireUser(uid);
    const fansQuery = isApprovedHost(me)
      ? db.collectionGroup('following').where('hostId', '==', uid)
      : db.collectionGroup('following').where('targetId', '==', uid);
    const [followingSnap, fanSnap, friendSnap, blocked] = await Promise.all([
      db.collection(`users/${uid}/following`).limit(CONTACT_LIMIT).get(),
      fansQuery.limit(CONTACT_LIMIT).get(),
      db.collection('friendships').where('participantIds', 'array-contains', uid).limit(CONTACT_LIMIT).get(),
      blockedSet(uid),
    ]);
    const timestamps = {};
    const followingIds = followingSnap.docs.map(doc => { if (tab === 'following') timestamps[doc.id] = toMs(doc.data().createdAt); return doc.id; });
    const fanIds = fanSnap.docs.map(doc => { const parts = doc.ref.path.split('/'); const fan = parts[1]; if (parts.length !== 4 || parts[3] !== uid) return null; if (tab === 'fans') timestamps[fan] = toMs(doc.data().createdAt); return fan; }).filter(Boolean);
    const friendIds = friendSnap.docs.filter(doc => doc.data().active === true).map(doc => { const other = (doc.data().participantIds || []).find(id => id !== uid); if (tab === 'friends' && other) timestamps[other] = toMs(doc.data().activatedAt); return other; }).filter(Boolean);
    let rows = buildContacts({tab: tab === 'close' ? 'friends' : tab, followingIds, fanIds, friendIds, timestamps});
    let warmth = {};
    if (tab === 'close' || tab === 'friends') {
      const [calls, sent, received, conversations] = await Promise.all([
        db.collection('calls').where('participantIds', 'array-contains', uid).limit(WARMTH_SOURCE_LIMIT).get(),
        db.collection('giftTransactions').where('consumerUid', '==', uid).limit(WARMTH_SOURCE_LIMIT).get(),
        db.collection('giftTransactions').where('hostUid', '==', uid).limit(WARMTH_SOURCE_LIMIT).get(),
        db.collection('conversations').where('participantIds', 'array-contains', uid).limit(WARMTH_SOURCE_LIMIT).get(),
      ]);
      warmth = warmthScores({uid, friendIds, calls: calls.docs.map(d => d.data()), gifts: [...sent.docs, ...received.docs].map(d => d.data()), conversations: conversations.docs.map(d => d.data())});
      if (tab === 'close') rows = rows.filter(row => warmth[row.uid] >= CLOSE_FRIEND_WARMTH).sort((a, b) => warmth[b.uid] - warmth[a.uid] || a.uid.localeCompare(b.uid));
    }
    const identities = await projectAll(rows.map(row => row.uid), blocked);
    return {tab, items: rows.filter(row => identities.has(row.uid)).map(row => ({...identities.get(row.uid), youFollow: row.youFollow, followsYou: row.followsYou, isFriend: row.isFriend,
      ...(warmth[row.uid] !== undefined ? {warmth: warmth[row.uid], closeFriend: warmth[row.uid] >= CLOSE_FRIEND_WARMTH} : {})}))};
  };

  // Idempotent per follower: a retried trigger or a re-follow updates the same notice.
  const notifyFollow = async (followerUid, targetUid) => {
    if (!validId(followerUid) || !validId(targetUid) || followerUid === targetUid) return {written: false};
    return db.runTransaction(async tx => {
      const [edge, follower, target, left, right] = await Promise.all([
        tx.get(db.doc(`users/${followerUid}/following/${targetUid}`)), tx.get(db.doc(`users/${followerUid}`)), tx.get(db.doc(`users/${targetUid}`)),
        tx.get(db.doc(`users/${followerUid}/blocked/${targetUid}`)), tx.get(db.doc(`users/${targetUid}/blocked/${followerUid}`)),
      ]);
      if (!edge.exists || !follower.exists || !target.exists || left.exists || right.exists || follower.data().isDemo === true) return {written: false};
      const ref = db.doc(`users/${targetUid}/notices/follow_${followerUid}`), existing = await tx.get(ref);
      const edgeMs = toMs(edge.data().createdAt);
      if (existing.exists && existing.data().edgeCreatedAtMs === edgeMs) return {written: false};
      const name = identity(followerUid, follower.data()).username || 'Someone';
      tx.set(ref, {type: 'follow', actorUid: followerUid, title: 'New fan', body: `${name} followed you.`, isRead: false, edgeCreatedAtMs: edgeMs, createdAt: FieldValue.serverTimestamp()});
      return {written: true};
    });
  };

  const notifyFriendship = async (firstUid, secondUid) => {
    const pair = [firstUid, secondUid];
    if (!pair.every(validId) || firstUid === secondUid) return {written: false};
    const profiles = await Promise.all(pair.map(profile));
    if (profiles.some(value => !value)) return {written: false};
    const batch = db.batch();
    pair.forEach((uid, index) => {
      const otherUid = pair[1 - index], name = identity(otherUid, profiles[1 - index]).username || 'Someone';
      batch.set(db.doc(`users/${uid}/notices/friend_${otherUid}`), {type: 'friend', actorUid: otherUid, title: 'New friend', body: `You and ${name} follow each other. Chat is free between friends.`, isRead: false, createdAt: FieldValue.serverTimestamp()});
    });
    await batch.commit();
    return {written: true};
  };

  const giftHistory = async (uid, input) => {
    const {direction = 'sent'} = requireInput(input, ['direction']);
    if (!GIFT_DIRECTIONS.includes(direction)) fail('invalid-argument', 'Choose sent or received gifts.');
    await requireUser(uid);
    const field = direction === 'sent' ? 'consumerUid' : 'hostUid', counterpartField = direction === 'sent' ? 'hostUid' : 'consumerUid';
    const [snap, blocked] = await Promise.all([db.collection('giftTransactions').where(field, '==', uid).orderBy('createdAtMs', 'desc').limit(GIFT_LIMIT).get(), blockedSet(uid)]);
    const records = snap.docs.map(doc => doc.data()).filter(record => record.status === 'succeeded');
    const identities = await projectAll(records.map(record => record[counterpartField]), new Set());
    return {direction, items: records.map(record => {
      const otherUid = record[counterpartField];
      return {transactionId: record.transactionId, giftName: record.giftSnapshot?.name || 'Gift', giftAsset: record.giftSnapshot?.asset || '', priceCredits: record.priceCredits, source: record.source || 'chat', createdAtMs: record.createdAtMs || 0,
        counterpart: blocked.has(otherUid) ? {uid: '', username: 'Unavailable user', profilePic: ''} : identities.get(otherUid) || {uid: '', username: 'Amira user', profilePic: ''}};
    })};
  };

  // A host sees their own supporters; nobody else can list another person's gifters.
  const topGifters = async uid => {
    const me = await requireUser(uid);
    if (!isApprovedHost(me)) fail('permission-denied', 'Only approved Hosts have a supporter board.');
    const [snap, blocked] = await Promise.all([db.collection('giftTransactions').where('hostUid', '==', uid).orderBy('createdAtMs', 'desc').limit(TOP_GIFTER_SOURCE_LIMIT).get(), blockedSet(uid)]);
    const ranked = rankGifters(snap.docs.map(doc => doc.data()).filter(record => !blocked.has(record.consumerUid)));
    const identities = await projectAll(ranked.map(row => row.uid), blocked);
    return {items: ranked.filter(row => identities.has(row.uid)).map((row, index) => ({...identities.get(row.uid), rank: index + 1, totalCredits: row.totalCredits, giftCount: row.giftCount}))};
  };

  // A request only; staff complete deletion after settling balances and holds.
  const requestAccountDeletion = async (uid, input) => {
    const {reason = ''} = requireInput(input, ['reason']);
    if (typeof reason !== 'string' || reason.length > DELETION_REASON_MAX) fail('invalid-argument', 'Keep the reason under 500 characters.');
    await requireUser(uid);
    const ref = db.doc(`accountDeletionRequests/${uid}`);
    return db.runTransaction(async tx => {
      const existing = await tx.get(ref);
      if (existing.exists && existing.data().status === 'pending') return {status: 'pending'};
      tx.set(ref, {uid, status: 'pending', reason: reason.trim(), requestedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp()});
      return {status: 'pending'};
    });
  };
  const cancelAccountDeletion = async uid => {
    await requireUser(uid);
    const ref = db.doc(`accountDeletionRequests/${uid}`);
    return db.runTransaction(async tx => {
      const existing = await tx.get(ref);
      if (!existing.exists || existing.data().status !== 'pending') return {status: 'none'};
      tx.set(ref, {status: 'cancelled', updatedAt: FieldValue.serverTimestamp()}, {merge: true});
      return {status: 'none'};
    });
  };
  const accountDeletionStatus = async uid => {
    await requireUser(uid);
    const snap = await db.doc(`accountDeletionRequests/${uid}`).get();
    return {status: snap.exists && snap.data().status === 'pending' ? 'pending' : 'none'};
  };

  return {listContacts, notifyFollow, notifyFriendship, giftHistory, topGifters, requestAccountDeletion, cancelAccountDeletion, accountDeletionStatus};
};

module.exports = {createSocialHub, buildContacts, rankGifters, warmthScores, CONTACT_TABS};
