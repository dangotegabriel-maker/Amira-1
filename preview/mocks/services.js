// Every src/services/* module resolves here in preview mode. Named exports
// that aren't listed fall back to harmless async stubs.
import { CONSUMER, CONVERSATIONS, HOSTS, MESSAGES, NOTICES } from './data';

const later = (value) => Promise.resolve(value);
const subscribe = (value) => (...args) => { const cb = args.find((arg) => typeof arg === 'function'); setTimeout(() => cb && cb(value), 0); return () => {}; };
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
const services = {
  hostEarningsService: { subscribe: (onValue) => { setTimeout(() => onValue({ pendingCreditsEquivalent: 2480 }), 0); return () => {}; } },
  hostPayoutService: { terms: () => later({ pesewasPerCredit: 10, minimumCredits: 500, currency: 'GHS', networks: ['MTN', 'Telecel', 'AirtelTigo'] }), list: () => later({ payouts: [{ id: 'p0', status: 'paid', amountMinor: 8000, currency: 'GHS', network: 'MTN', numberLast4: '4567' }] }) },
  referralService: { summary: () => later({ code: 'AMR-204816', rewardCredits: 50, invited: 3, rewarded: 1, earnedCredits: 50, canEnterCode: true, enteredCode: null }) },
  vipService: { state: () => later({ state: 'FREE', active: false }), plans: () => later({ available: true, plans: [{ planId: 'vip_3_day', amountMinor: 1500, currency: 'GHS' }, { planId: 'vip_7_day', amountMinor: 3000, currency: 'GHS' }, { planId: 'vip_30_day', amountMinor: 9000, currency: 'GHS' }] }) },
  creditWalletService: { getWallet: () => later({ totalCredits: 120 }), listPackages: () => later({ packages: Object.entries(PACKAGES).map(([id, value]) => ({ id, ...value })) }), initializeRecharge: () => later({}), verifyRecharge: () => later({}) },
  discoveryService: { getConsumersForHosts: () => later(FANS), getFollowingConsumers: () => later(FANS.slice(0, 1)), getBestMatch: (hosts, _user, skipped = []) => (hosts || []).find((item) => !skipped.includes(item.uid)) || null, getApprovedHosts: () => later(HOSTS), getNewHosts: () => later(HOSTS.slice(2)), getFollowingHosts: () => later(HOSTS.slice(0, 3)), isNewHost: () => false },
  hostProfileService: { get: (uid) => later({ ...host(uid), social: { liked: false, following: false, followers: 1240, followingCount: 12, likes: 3200 } }), setLiked: (uid, liked) => later({ liked }), hide: () => later({}) },
  hostActivityService: { getConsumer: () => later(CONSUMER), list: () => later({ events: EVENTS }) },
  hostConnectService: { availability: () => later({ availability: 'online', canToggle: true }), today: () => later({ visitors: 14 }), setAvailability: (availability) => later({ availability, canToggle: true }) },
  quickMatchService: { state: () => later({ status: 'idle' }), requestId: () => 'q1' },
  callReviewService: { subscribeReputation: subscribe({ averageRating: 4.9, reviewCount: 128 }) },
  followService: { subscribeRelationship: subscribe({ following: false, label: 'Follow', blocked: false, blockedByMe: false }), follow: () => later(true), unfollow: () => later(false) },
  giftService: { publicHostGifts: () => later({ gifts: [{ giftId: 'rose', name: 'Rose', count: 120 }, { giftId: 'crown', name: 'Crown', count: 8 }] }), catalog: () => later({ gifts: [] }), requestId: () => 'r', send: () => later({}) },
  profileViewService: { track: () => later({}), getAggregateCount: () => later(5) },
  levelService: { getConsumer: () => later({ level: 2 }) },
  messagingService: {
    subscribeInbox: subscribe(CONVERSATIONS), subscribeMessages: subscribe(MESSAGES), subscribeConversation: subscribe({ id: 'h1__me', participantIds: ['me', 'h1'], lastReadAt: {}, unreadCounts: {} }),
    getConversationId: (a, b) => [a, b].sort().join('__'), prepareConversation: () => later({ exists: true }), createMessageId: () => 'x', sendText: () => later({}), markRead: () => later({}),
  },
  presenceService: { get: (uid) => later({ state: host(uid).hostStatus.availability === 'online' ? 'online' : 'offline' }), isOnline: (value) => value?.state === 'online', start: () => () => {}, freshnessMs: 180000 },
  noticeService: { subscribe: subscribe(NOTICES), markRead: () => later({}) },
  callHistoryService: { listPage: () => later({ records: [], cursor: null, hasMore: false }) },
  publicIdentityService: { calls: () => later([]), message: (uid) => later({ ...host(uid), uid }) },
  conversationPrefsService: { subscribeAll: subscribe({ h1__me: { pinned: true } }), subscribe: subscribe({}), update: () => later({}) },
  chatPassService: { getAccess: () => later({ allowed: true, source: 'friend' }) },
  sponsoredInviteService: { pending: () => later([]), respond: () => later({}), send: () => later({}) },
  hostApplicationService: { getApplication: () => later(null) },
  amiraIdentityService: { ensure: () => later({ amiraId: 'AMR-204816' }) },
  blockService: { getRelationship: () => later({ blocked: false, blockedByMe: false }), block: () => later({}), unblock: () => later({}) },
  reportService: { submit: () => later({}) },
  socialHubService: { deletionStatus: () => later({ status: 'none' }), contacts: () => later({ items: [] }), giftHistory: () => later({ items: [] }), topGifters: () => later({ items: [] }) },
};
const stub = new Proxy({}, { get: (_t, method) => (method === 'then' ? undefined : (...args) => { const cb = args.find((arg) => typeof arg === 'function'); if (/^subscribe/.test(String(method))) { return () => {}; } return later(null); }) });
module.exports = new Proxy(services, { get: (target, name) => (name === '__esModule' ? true : target[name] || (typeof name === 'string' && /Service$/.test(name) ? stub : (() => null))) });
