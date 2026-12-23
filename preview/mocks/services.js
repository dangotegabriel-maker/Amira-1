// Every src/services/* module resolves here in preview mode. Named exports
// that aren't listed fall back to harmless async stubs.
import { CONSUMER, CONVERSATIONS, HOSTS, MESSAGES, NOTICES } from './data';

const later = (value) => Promise.resolve(value);
const subscribe = (value) => (...args) => { const cb = args.find((arg) => typeof arg === 'function'); setTimeout(() => cb && cb(value), 0); return () => {}; };
const popup = () => (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('popup') : null);
const host = (uid) => HOSTS.find((item) => item.uid === uid) || HOSTS[0];

const FANS = [
  { uid: 'c1', username: 'Kwame', age: 29, countryCode: 'GH', bio: 'Football, highlife and good food', profilePic: 'https://preview.amira.local/img/p9.png' },
  { uid: 'c2', username: 'Daniel', age: 33, countryCode: 'NG', interests: ['Travel', 'Movies'], profilePic: 'https://preview.amira.local/img/p10.png' },
  { uid: 'c3', username: 'Marco', age: 31, countryCode: 'IT', bio: 'Learning Twi slowly', profilePic: '' },
];
const minutesAgo = (m) => Date.now() - m * 60000;
const EVENTS = [
  { id: 'e1', type: 'Calls', durationSeconds: 754, timestampMs: minutesAgo(12), canInteract: true, actor: FANS[0] },
  { id: 'e2', type: 'Gifts', giftName: 'Rose', earningCreditsEquivalent: 4, timestampMs: minutesAgo(40), canInteract: true, actor: FANS[1] },
  { id: 'e3', type: 'Visitors', timestampMs: minutesAgo(95), canInteract: true, actor: FANS[2] },
  { id: 'e4', type: 'Followers', timestampMs: minutesAgo(300), canInteract: true, actor: FANS[0] },
];

const PACKAGES = require('../../functions/src/creditPackages').DEFAULT_CREDIT_PACKAGES;
// A member on day 6 of a streak, partway through today's goals. ?journey=new shows a first week.
const memberJourney = () => {
  const J = require('../../functions/src/memberJourneyDomain'), L = require('../../functions/src/levelDomain');
  const mode = new URLSearchParams(window.location.search).get('journey'), now = Date.now(), day = J.DAY_MS, fresh = mode === 'new';
  let state = { startedAtMs: now - (fresh ? 1 : 40) * day };
  const add = (n, event, at) => { for (let i = 0; i < n; i += 1) state = J.applyEvent(state, event, at).state; };
  (fresh ? [1] : [12, 11, 10, 9, 8, 7, 6, 4, 3, 2, 1]).forEach((back) => { add(1, { type: 'checkIn' }, now - back * day); add(5, { type: 'visit' }, now - back * day); add(10, { type: 'message' }, now - back * day); });
  state.gifts = []; add(1, { type: 'checkIn' }, now); add(5, { type: 'visit' }, now); add(fresh ? 3 : 10, { type: 'message' }, now); add(1, { type: 'talk', seconds: 130 }, now);
  const account = { activityPoints: fresh ? 1300 : 16400, lifetimeQualifyingPurchasedCredits: fresh ? 0 : 20000 }, level = L.progress(account);
  state.levelSeen = mode === 'levelup' ? level.level - 1 : level.level;
  return J.describe(state, now, { level, thresholds: L.STARTER_THRESHOLDS, milestones: Object.entries(L.STARTER_MILESTONES).map(([n, reward]) => ({ level: Number(n), reward, claimed: Number(n) < level.level, eligible: Number(n) === level.level })) });
};
const services = {
  memberJourneyService: { get: () => later(memberJourney()), claimGift: () => later({ reward: { freeMessages: 1 } }), acknowledgeLevelUp: () => later({}) },
  hostEarningsService: { subscribe: (onValue) => { setTimeout(() => onValue({ pendingCreditsEquivalent: 2480 }), 0); return () => {}; } },
  hostPayoutService: { terms: () => later({ creditsPerPesewa: 10, minimumCredits: 50000, currency: 'GHS', networks: ['MTN', 'Telecel', 'AirtelTigo'] }), list: () => later({ payouts: [{ id: 'p0', status: 'paid', amountMinor: 8000, currency: 'GHS', network: 'MTN', numberLast4: '4567' }] }) },
  referralService: { summary: () => later({ code: 'AMR-204816', rewardCredits: 50, invited: 3, rewarded: 1, earnedCredits: 50, canEnterCode: true, enteredCode: null }) },
  vipService: { state: () => later({ state: 'FREE', active: false }), plans: () => later({ available: true, plans: [{ planId: 'vip_3_day', amountMinor: 1500, currency: 'GHS' }, { planId: 'vip_7_day', amountMinor: 3000, currency: 'GHS' }, { planId: 'vip_30_day', amountMinor: 9000, currency: 'GHS' }] }) },
  creditWalletService: { getWallet: () => later({ totalCredits: 120 }), listHistory: () => later({ entries: [
    { id: 'e1', type: 'video_call_increment', direction: 'debit', credits: 25, createdAtMs: Date.now() - 3600000 },
    { id: 'e2', type: 'bonus_grant', direction: 'credit', credits: 78, createdAtMs: Date.now() - 86400000 },
    { id: 'e3', type: 'recharge', direction: 'credit', credits: 260, createdAtMs: Date.now() - 86400000 },
    { id: 'e4', type: 'gift_send', direction: 'debit', credits: 99, createdAtMs: Date.now() - 2 * 86400000 },
  ] }), listPurchases: () => later({ purchases: [
    { reference: 'amr_2', product: 'credits', credits: 260, amountMinor: 2500, currency: 'GHS', status: 'succeeded', createdAtMs: Date.now() - 86400000 },
    { reference: 'vip_1', product: 'vip', durationDays: 7, amountMinor: 3000, currency: 'GHS', status: 'succeeded', createdAtMs: Date.now() - 5 * 86400000 },
    { reference: 'amr_1', product: 'credits', credits: 100, amountMinor: 1000, currency: 'GHS', status: 'failed', createdAtMs: Date.now() - 9 * 86400000 },
  ] }), listPackages: () => later({ flashSale: popup() === 'flash' || popup() === 'sale' ? { bonusPercent: 20, maxBonusCredits: 500, endsAtMs: Date.now() + 29 * 60000 + 55000 } : null, firstRecharge: { eligible: true, bonusPercent: 30, maxBonusCredits: 300 }, packages: Object.entries(PACKAGES).map(([id, value], i) => ({ id, ...value, ...(i ? { bonusPercent: [0, 4, 8, 12, 15][i] } : {}) })) }), initializeRecharge: () => later({}), verifyRecharge: () => later({}) },
  discoveryService: { getConsumersForHosts: () => later(FANS), getFollowingConsumers: () => later(FANS.slice(0, 1)), getBestMatch: (hosts, _user, skipped = []) => (hosts || []).find((item) => !skipped.includes(item.uid)) || null, getApprovedHosts: () => later(HOSTS), getNewHosts: () => later(HOSTS.slice(2)), getFollowingHosts: () => later(HOSTS.slice(0, 3)), isNewHost: () => false },
  hostProfileService: { get: (uid) => later({ ...host(uid), social: { liked: false, following: false, followers: 1240, followingCount: 12, likes: 3200 } }), setLiked: (uid, liked) => later({ liked }), hide: () => later({}) },
  hostActivityService: { getConsumer: () => later(CONSUMER), list: () => later({ events: EVENTS }) },
  HOST_REMINDER_TYPES: [{ type: 'host_streak', label: 'Streak about to end' }], MEMBER_REMINDER_TYPES: [{ type: 'member_streak', label: 'Streak about to end' }, { type: 'member_reward', label: 'Gifts waiting for you' }],
  pushService: { preferences: () => later({ muted: {}, hasToken: true }), setMuted: () => later({}), register: () => later({}), onOpen: () => () => {} },
  hostJourneyService: { get: () => later({ today: { done: 2, total: 5, tasks: [] }, streak: { count: 6 }, week: { medals: [], paidMinutes: 84 }, level: 7, rank: { name: 'Rising' } }), acknowledgeLevelUp: () => later({}) },
  hostConnectService: { availability: () => later({ availability: 'online', canToggle: true }), today: () => later({ visitors: 14 }), setAvailability: (availability) => later({ availability, canToggle: true }) },
  // ?match=searching, matched or none shows those states of the Match tab after tapping Start.
  quickMatchService: (() => { const mode = new URLSearchParams(window.location.search).get('match'); const value = mode === 'matched' ? { requestId: 'q1', status: 'accepted', host: { uid: 'h2', username: 'Abena', countryName: 'Ghana', profilePic: HOSTS[1].profilePic } } : { requestId: 'q1', status: 'offering' }; return { summary: () => later({ available: mode === 'none' ? 0 : 1, dailyAllowance: 1, vipActive: false, history: [] }), start: () => later(value), state: () => later(value), cancel: () => later({ requestId: 'q1', status: 'cancelled' }), requestId: () => 'q1' }; })(),
  callService: { subscribe: (id, cb) => { const status = new URLSearchParams(window.location.search).get('call') || 'connected'; setTimeout(() => cb({ callId: 'c1', status, ratePerMinute: 2500, callerId: 'me', receiverId: 'h1', participantIds: ['me', 'h1'], billingMode: status === 'connected' ? 'paid' : 'preview', connectedAtMs: Date.now() - 95000, paidStartedAtMs: Date.now() - 35000, serverNowMs: Date.now() }), 0); return () => {}; }, getRtcCredentials: () => later({}), acknowledgeConnected: () => later({}), syncPaymentState: () => later({}), reportConnection: () => later({}), settleIncrement: () => later({}), end: () => later({}) },
  rtcService: { startLocalPreview: () => later(false), stopLocalPreview: () => {}, subscribe: () => () => {}, requestPermissions: () => later(true), joinSession: () => later({}), leaveSession: () => later({}), getRemoteUid: () => null, setCameraEnabled: () => {}, setMicrophoneMuted: () => {}, switchCamera: () => {} },
  callReviewService: { subscribeReputation: subscribe({ averageRating: 4.9, reviewCount: 128 }), status: () => later({ rating: 0 }), submit: () => later({}) },
  followService: { subscribeRelationship: subscribe({ following: true, followedBy: true, valid: true, label: 'Friends', blocked: false, blockedByMe: false }), follow: () => later(true), unfollow: () => later(false) },
  giftService: { publicHostGifts: () => later({ gifts: [{ giftId: 'rose', name: 'Rose', count: 120 }, { giftId: 'crown', name: 'Crown', count: 8 }] }), catalog: () => { const { STARTER_GIFTS } = require('../../shared/giftCatalog'); const level = 2, bond = 1; const lock = (g) => g.vipOnly ? { reason: 'vip_required' } : g.minLevel > level ? { reason: 'level_required', requiredLevel: g.minLevel } : g.minBond > bond ? { reason: 'bond_required', requiredBond: g.minBond } : null; return later({ available: true, vip: false, level: { level, qualifyingCredits: 42000, nextLevel: 3, nextAt: 70000, creditsToNext: 28000 }, bond: { level: 1, name: 'Fan', points: 12000, nextLevel: 2, nextName: 'Friend', nextAt: 30000 }, gifts: STARTER_GIFTS.map(({ economicsVersion, enabled, ...g }) => ({ ...g, locked: lock(g) })) }); }, requestId: () => 'r', send: () => later({}) },
  profileViewService: { track: () => later({}), getAggregateCount: () => later(5), result: () => later({ count: 3, locked: false, reveal: true, views: HOSTS.slice(0, 3).map((h, i) => ({ viewerUid: h.uid, identity: { uid: h.uid, username: h.username, profilePic: h.profilePic }, lastViewedAtMs: minutesAgo(30 + i * 200) })) }) },
  levelService: { getConsumer: () => later({ level: 2 }), getOwn: () => later({ level: 2, thresholdsConfigured: true, milestones: [{ level: 1, reward: { freeMessages: 2 }, claimed: true }, { level: 2, reward: { freeVideoSeconds: 60, quickMatchCount: 1 }, eligible: true }, { level: 3, reward: { freeMessages: 5, quickMatchCount: 2 } }] }) },
  rewardsService: (() => { const balances = { freeMessages: 3, freeVideoSeconds: 90, quickMatchCount: 1 }; const day = (m, v, q) => ({ freeMessages: m, freeVideoSeconds: v, quickMatchCount: q }); const dash = { balances, checkIn: { totalClaims: 2, lastClaimDate: null }, dateKey: '2026-12-03', serverNowMs: Date.now(), nextDay: 3, alreadyClaimed: false, schedule: [day(1, 0, 0), day(1, 30, 0), day(2, 0, 0), day(1, 60, 0), day(2, 0, 1), day(2, 60, 0), day(3, 120, 1)], earnedVideoEnabled: true }; const task = (scope, id, title, description, progress, target, reward, extra = {}) => ({ scope, id, title, description, progress, target, reward: { description: reward }, ...extra }); return { getDashboard: () => later(popup() === 'daily' || !window.location.search.includes('MainTabs') ? dash : { ...dash, alreadyClaimed: true }), subscribe: subscribe({ ...balances, checkIn: dash.checkIn }), claimDailyCheckIn: () => later(dash), claimTask: () => later({}), getTasks: () => later({ configAvailable: true, gettingStarted: [task('start', 'photo', 'Add a profile photo', 'Help Hosts recognise you.', 1, 1, '1 Chat Pass', { claimable: true }), task('start', 'follow', 'Follow 3 Hosts', 'Find people you like.', 1, 3, '1 Quick Match')], daily: [task('daily', 'call', 'Have a video call', 'Connect with any Host today.', 0, 1, '30s Free Video Time'), task('daily', 'chat', 'Send 5 messages', 'Keep a conversation going.', 5, 5, '1 Chat Pass', { claimed: true })] }) }; })(),
  storyService: { mine: () => later({ live: HOSTS[0].stories, moments: HOSTS[0].moments }), listPage: () => later({ items: HOSTS[0].moments, cursor: null, hasMore: false }), post: () => later({}), remove: () => later({}) },
  supportService: { submit: () => later({}) },
  SUPPORT_CATEGORIES: [{ key: 'account', label: 'Account or login' }, { key: 'payment', label: 'Credits or payment' }, { key: 'call', label: 'Video call problem' }, { key: 'safety', label: 'Safety concern' }, { key: 'host', label: 'Becoming a Host' }, { key: 'feedback', label: 'Feedback or idea' }],
  validateTicket: () => '',
  messagingService: {
    subscribeInbox: subscribe(CONVERSATIONS), subscribeMessages: subscribe(MESSAGES), subscribeConversation: subscribe({ id: 'h1__me', participantIds: ['me', 'h1'], lastReadAt: {}, unreadCounts: {} }),
    getConversationId: (a, b) => [a, b].sort().join('__'), prepareConversation: () => later({ exists: true }), createMessageId: () => 'x', sendText: () => later({}), markRead: () => later({}),
  },
  presenceService: { get: (uid) => later({ state: host(uid).hostStatus.availability === 'online' ? 'online' : 'offline' }), isOnline: (value) => value?.state === 'online', start: () => () => {}, freshnessMs: 180000 },
  noticeService: { subscribe: subscribe(NOTICES), markRead: () => later({}) },
  callHistoryService: { listPage: () => later({ records: [['k1', 'h1', 'ended', 754, 30], ['k2', 'h2', 'missed', 0, 300, 'no_answer'], ['k3', 'h4', 'ended', 312, 1500]].map(([callId, other, status, durationSeconds, m, endReason]) => ({ callId, participantIds: ['me', other], callerId: 'me', receiverId: other, status, endReason, durationSeconds, connectedAt: status === 'ended' ? new Date(minutesAgo(m + 13)) : null, endedAt: new Date(minutesAgo(m)), createdAt: new Date(minutesAgo(m + 14)) })), cursor: null, hasMore: false }) },
  publicIdentityService: { blocked: () => later([{ uid: 'c9', username: 'Blocked member', profilePic: '' }]), findByAmiraId: () => later({ code: 'AMR-482913', person: { uid: 'h2', username: host('h2').username, profilePic: host('h2').profilePic, isHost: true } }), calls: (ids) => later(ids.map((callId, i) => ({ callId, identity: { uid: ['h1', 'h2', 'h4'][i], username: ['Esi', 'Abena', 'Adwoa'][i], profilePic: HOSTS[[0, 1, 3][i]].profilePic }, canInteract: true }))), message: (uid) => later({ ...(FANS.find((f) => f.uid === uid) || host(uid)), uid, canInteract: true }) },
  conversationPrefsService: { subscribeAll: subscribe({ h1__me: { pinned: true } }), subscribe: subscribe({}), update: () => later({}) },
  chatPassService: { getAccess: () => later({ allowed: true, source: 'friend' }) },
  sponsoredInviteService: { pending: () => later([]), respond: () => later({}), send: () => later({}) },
  hostApplicationService: { getApplication: () => later(null) },
  amiraIdentityService: { ensure: () => later({ amiraId: 'AMR-204816' }) },
  blockService: { getRelationship: () => later({ blocked: false, blockedByMe: false }), block: () => later({}), unblock: () => later({}) },
  reportService: { submit: () => later({}) },
  socialHubService: { deletionStatus: () => later({ status: 'none' }), contacts: (tab) => later({ items: tab === 'fans' ? FANS.map((f, i) => ({ uid: f.uid, username: f.username, profilePic: f.profilePic, youFollow: i === 0, followsYou: true, isFriend: i === 0 })) : tab === 'close' ? [{ ...host('h1'), uid: 'h1', youFollow: true, followsYou: true, isFriend: true, warmth: 85, closeFriend: true }, { ...host('h2'), uid: 'h2', youFollow: true, followsYou: true, isFriend: true, warmth: 45, closeFriend: true }, { ...host('h3'), uid: 'h3', youFollow: true, followsYou: true, isFriend: true, warmth: 25, closeFriend: true }] : [] }), giftHistory: (direction) => later({ direction, items: [['Rose', 9, 40], ['Teddy bear', 99, 300], ['Diamond ring', 499, 2000]].map(([giftName, priceCredits, m], i) => ({ transactionId: 'g' + i, giftName, giftAsset: '', priceCredits, source: i ? 'call' : 'chat', createdAtMs: minutesAgo(m), counterpart: direction === 'received' ? { uid: FANS[i].uid, username: FANS[i].username, profilePic: FANS[i].profilePic } : { uid: HOSTS[i].uid, username: HOSTS[i].username, profilePic: HOSTS[i].profilePic } })) }), topGifters: () => later({ items: FANS.map((f, i) => ({ uid: f.uid, username: f.username, profilePic: f.profilePic, rank: i + 1, totalCredits: [2400, 980, 310][i], giftCount: [18, 9, 4][i] })) }) },
};
const stub = new Proxy({}, { get: (_t, method) => (method === 'then' ? undefined : (...args) => { const cb = args.find((arg) => typeof arg === 'function'); if (/^subscribe/.test(String(method))) { return () => {}; } return later(null); }) });
module.exports = new Proxy(services, { get: (target, name) => (name === '__esModule' ? true : target[name] || (typeof name === 'string' && /Service$/.test(name) ? stub : (() => null))) });
