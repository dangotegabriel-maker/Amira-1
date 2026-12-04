const {createSocialHub, buildContacts, rankGifters, warmthScores} = require('../socialHub');
class HttpsError extends Error { constructor(code, message) { super(message); this.code = code; } }
const FieldValue = {serverTimestamp: () => 'now'};
let docs;
const snap = path => ({id: path.split('/').at(-1), exists: docs.has(path), data: () => docs.get(path), ref: {path}});
const depth = path => path.split('/').length;
const query = (match) => {
  const filters = []; let order = null; let cap = Infinity;
  const q = {
    where: (field, op, value) => { filters.push([field, op, value]); return q; },
    orderBy: (field, dir) => { order = [field, dir]; return q; },
    limit: n => { cap = n; return q; },
    get: async () => {
      let rows = [...docs.keys()].filter(match).map(snap).filter(s => filters.every(([field, op, value]) => op === '==' ? s.data()[field] === value : (s.data()[field] || []).includes(value)));
      if (order) rows = rows.sort((a, b) => (order[1] === 'desc' ? -1 : 1) * ((a.data()[order[0]] || 0) - (b.data()[order[0]] || 0)));
      return {docs: rows.slice(0, cap)};
    },
  };
  return q;
};
const db = {
  doc: path => ({path, get: async () => snap(path)}),
  collection: path => query(key => key.startsWith(path + '/') && depth(key) === depth(path) + 1),
  collectionGroup: name => query(key => key.split('/').at(-2) === name),
  runTransaction: async fn => fn({get: async ref => snap(ref.path), set: (ref, value, opts) => docs.set(ref.path, opts?.merge ? {...docs.get(ref.path), ...value} : value)}),
  batch: () => { const ops = []; return {set: (ref, value) => ops.push([ref.path, value]), commit: async () => ops.forEach(([path, value]) => docs.set(path, value))}; },
};
const hub = createSocialHub({db, FieldValue, HttpsError});
const host = name => ({username: name, hostStatus: {isApproved: true}});
const consumer = name => ({username: name, hostStatus: {isApproved: false}});

beforeEach(() => {
  docs = new Map([
    ['users/c1', consumer('Kofi')], ['users/c2', consumer('Ama')], ['users/c3', consumer('Blocked')],
    ['users/h1', host('Esi')], ['users/h2', host('Abena')], ['users/h3', host('Shy')],
  ]);
});

test('buildContacts flags follow-back and friendship per counterpart', () => {
  const rows = buildContacts({tab: 'fans', followingIds: ['a'], fanIds: ['a', 'b'], friendIds: ['a'], timestamps: {a: 1, b: 2}});
  expect(rows).toEqual([
    {uid: 'b', youFollow: false, followsYou: true, isFriend: false, sinceMs: 2},
    {uid: 'a', youFollow: true, followsYou: true, isFriend: true, sinceMs: 1},
  ]);
});

test('host contacts list consumer fans, mark follow-back and hide blocked users', async () => {
  docs.set('users/c1/following/h1', {consumerId: 'c1', hostId: 'h1', createdAt: 5});
  docs.set('users/c2/following/h1', {consumerId: 'c2', hostId: 'h1', createdAt: 9});
  docs.set('users/c3/following/h1', {consumerId: 'c3', hostId: 'h1', createdAt: 7});
  docs.set('users/h1/following/c1', {sourceId: 'h1', targetId: 'c1', createdAt: 3});
  docs.set('users/h1/blocked/c3', {blockedUid: 'c3'});
  const {items} = await hub.listContacts('h1', {tab: 'fans'});
  expect(items.map(item => [item.uid, item.username, item.youFollow])).toEqual([['c2', 'Ama', false], ['c1', 'Kofi', true]]);
  expect(Object.keys(items[0]).sort()).toEqual(['followsYou', 'isFriend', 'profilePic', 'uid', 'username', 'youFollow']);
});

test('consumer fans are hosts that follow them; friends need an active friendship', async () => {
  docs.set('users/h2/following/c1', {sourceId: 'h2', targetId: 'c1', createdAt: 1});
  docs.set('friendships/f1', {participantIds: ['c1', 'h2'], active: true, activatedAt: 4});
  docs.set('friendships/f2', {participantIds: ['c1', 'h3'], active: false});
  expect((await hub.listContacts('c1', {tab: 'fans'})).items.map(item => item.uid)).toEqual(['h2']);
  expect((await hub.listContacts('c1', {tab: 'friends'})).items.map(item => [item.uid, item.isFriend])).toEqual([['h2', true]]);
});

test('contacts reject unknown tabs and extra fields', async () => {
  await expect(hub.listContacts('c1', {tab: 'everyone'})).rejects.toMatchObject({code: 'invalid-argument'});
  await expect(hub.listContacts('c1', {tab: 'fans', uid: 'h1'})).rejects.toMatchObject({code: 'invalid-argument'});
});

test('follow notice is written once per follow edge and skipped for blocked pairs', async () => {
  docs.set('users/c1/following/h1', {consumerId: 'c1', hostId: 'h1', createdAt: 5});
  expect(await hub.notifyFollow('c1', 'h1')).toEqual({written: true});
  expect(docs.get('users/h1/notices/follow_c1')).toMatchObject({type: 'follow', actorUid: 'c1', body: 'Kofi followed you.', isRead: false});
  expect(await hub.notifyFollow('c1', 'h1')).toEqual({written: false});
  docs.set('users/c2/following/h1', {consumerId: 'c2', hostId: 'h1', createdAt: 6});
  docs.set('users/h1/blocked/c2', {blockedUid: 'c2'});
  expect(await hub.notifyFollow('c2', 'h1')).toEqual({written: false});
  expect(docs.has('users/h1/notices/follow_c2')).toBe(false);
  expect(await hub.notifyFollow('c1', 'h2')).toEqual({written: false});
});

test('friendship notices go to both people', async () => {
  await hub.notifyFriendship('c1', 'h1');
  expect(docs.get('users/c1/notices/friend_h1').body).toContain('Esi');
  expect(docs.get('users/h1/notices/friend_c1').body).toContain('Kofi');
});

test('gift history lists only own succeeded gifts with a safe counterpart', async () => {
  docs.set('giftTransactions/t1', {transactionId: 't1', consumerUid: 'c1', hostUid: 'h1', priceCredits: 10, status: 'succeeded', createdAtMs: 1, giftSnapshot: {name: 'Rose'}});
  docs.set('giftTransactions/t2', {transactionId: 't2', consumerUid: 'c1', hostUid: 'h2', priceCredits: 50, status: 'succeeded', createdAtMs: 2, giftSnapshot: {name: 'Crown'}});
  docs.set('giftTransactions/t3', {transactionId: 't3', consumerUid: 'c2', hostUid: 'h1', priceCredits: 99, status: 'succeeded', createdAtMs: 3});
  docs.set('users/c1/blocked/h2', {blockedUid: 'h2'});
  const sent = await hub.giftHistory('c1', {direction: 'sent'});
  expect(sent.items.map(item => [item.transactionId, item.giftName, item.counterpart.username])).toEqual([['t2', 'Crown', 'Unavailable user'], ['t1', 'Rose', 'Esi']]);
  const received = await hub.giftHistory('h1', {direction: 'received'});
  expect(received.items.map(item => item.transactionId)).toEqual(['t3', 't1']);
});

test('only an approved host can read their own supporter board, ranked by total', async () => {
  docs.set('giftTransactions/a', {consumerUid: 'c1', hostUid: 'h1', priceCredits: 10, status: 'succeeded', createdAtMs: 1});
  docs.set('giftTransactions/b', {consumerUid: 'c2', hostUid: 'h1', priceCredits: 30, status: 'succeeded', createdAtMs: 2});
  docs.set('giftTransactions/c', {consumerUid: 'c1', hostUid: 'h1', priceCredits: 25, status: 'succeeded', createdAtMs: 3});
  docs.set('giftTransactions/d', {consumerUid: 'c2', hostUid: 'h1', priceCredits: 500, status: 'reversed', createdAtMs: 4});
  expect((await hub.topGifters('h1')).items.map(item => [item.uid, item.rank, item.totalCredits])).toEqual([['c1', 1, 35], ['c2', 2, 30]]);
  await expect(hub.topGifters('c1')).rejects.toMatchObject({code: 'permission-denied'});
});

test('rankGifters ignores malformed records', () => {
  expect(rankGifters([{status: 'succeeded', consumerUid: 'x', priceCredits: 1.5}, {status: 'succeeded', consumerUid: 'y', priceCredits: 2}])).toEqual([{uid: 'y', totalCredits: 2, giftCount: 1}]);
});

test('account deletion is a cancellable request, not an immediate delete', async () => {
  expect(await hub.accountDeletionStatus('c1')).toEqual({status: 'none'});
  expect(await hub.requestAccountDeletion('c1', {reason: 'Taking a break'})).toEqual({status: 'pending'});
  expect(docs.get('accountDeletionRequests/c1')).toMatchObject({uid: 'c1', status: 'pending', reason: 'Taking a break'});
  expect(docs.has('users/c1')).toBe(true);
  expect(await hub.accountDeletionStatus('c1')).toEqual({status: 'pending'});
  expect(await hub.cancelAccountDeletion('c1')).toEqual({status: 'none'});
  expect(await hub.accountDeletionStatus('c1')).toEqual({status: 'none'});
  await expect(hub.requestAccountDeletion('c1', {reason: 'x'.repeat(501)})).rejects.toMatchObject({code: 'invalid-argument'});
});

test('warmth scores friendships from calls, gifts and recent chat', () => {
  const now = Date.parse('2026-12-02T10:00:00Z');
  const scores = warmthScores({uid: 'c1', friendIds: ['h1', 'h2', 'h3'], nowMs: now,
    calls: [{participantIds: ['c1', 'h1'], connectedAtMs: 1}, {participantIds: ['c1', 'h1'], connectedAtMs: 2}, {participantIds: ['c1', 'h2']}, {participantIds: ['c1', 'x'], connectedAtMs: 3}],
    gifts: [{consumerUid: 'c1', hostUid: 'h1', status: 'succeeded'}, {consumerUid: 'c1', hostUid: 'h2', status: 'failed'}],
    conversations: [{participantIds: ['c1', 'h1'], lastMessageAt: now - 1000}, {participantIds: ['c1', 'h2'], lastMessageAt: now - 20 * 86400000}]});
  expect(scores).toEqual({h1: 40, h2: 5, h3: 0});
});

test('Close friends lists only warm friends, warmest first', async () => {
  docs.set('friendships/f1', {participantIds: ['c1', 'h1'], active: true, activatedAt: 4});
  docs.set('friendships/f2', {participantIds: ['c1', 'h2'], active: true, activatedAt: 5});
  docs.set('calls/k1', {participantIds: ['c1', 'h1'], connectedAtMs: 1});
  docs.set('calls/k2', {participantIds: ['c1', 'h1'], connectedAtMs: 2});
  docs.set('giftTransactions/g1', {consumerUid: 'c1', hostUid: 'h2', status: 'succeeded'});
  const close = await hub.listContacts('c1', {tab: 'close'});
  expect(close.items.map(item => [item.uid, item.warmth, item.closeFriend])).toEqual([['h1', 20, true]]);
  const friends = await hub.listContacts('c1', {tab: 'friends'});
  expect(friends.items.map(item => [item.uid, item.warmth])).toEqual([['h2', 5], ['h1', 20]]);
});
