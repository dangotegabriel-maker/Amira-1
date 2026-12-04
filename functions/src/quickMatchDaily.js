'use strict';
// Free daily Quick Matches and match history. Each UTC day a Consumer's Quick
// Match balance is topped up to a small free allowance (more for VIP). Unused
// free matches do not stack: the top-up only fills up to the allowance, and
// matches earned from rewards above it are kept.
const Q = require('./quickMatchDomain');
const V = require('./vipDomain');
const { utcDateKey } = require('./callDomain');

const DAILY_QUICK_MATCH_POLICY = Object.freeze({ free: 1, vip: 3 }); // placeholders
const HISTORY_LIMIT = 20;

const createQuickMatchDaily = ({ db, FieldValue, HttpsError, policy = DAILY_QUICK_MATCH_POLICY, clock = () => Date.now() }) => {
  const summary = async (uid) => {
    const balance = await db.runTransaction(async (tx) => {
      const now = clock(), dateKey = utcDateKey(new Date(now)), rewardRef = db.doc(`consumerRewards/${uid}`);
      const [user, vip, reward] = await Promise.all([tx.get(db.doc(`users/${uid}`)), tx.get(db.doc(`vipMemberships/${uid}`)), tx.get(rewardRef)]);
      if (!Q.eligibleConsumer(user.data())) throw new HttpsError('permission-denied', 'Quick Match is available to Consumer accounts only.');
      const vipActive = V.active(vip.data(), user.data(), now), allowance = vipActive ? policy.vip : policy.free;
      const current = Q.normalizeReward(reward.data());
      let available = current.available, grantedToday = 0;
      if (reward.data()?.quickMatchDailyKey !== dateKey) {
        grantedToday = Math.max(0, allowance - (current.available - current.reserved));
        available += grantedToday;
        tx.set(rewardRef, { quickMatchCount: available, quickMatchReserved: current.reserved, quickMatchDailyKey: dateKey,
          updatedAt: FieldValue.serverTimestamp() }, { merge: true });
      }
      return { available: Math.max(0, available - current.reserved), dailyAllowance: allowance, vipActive, grantedToday, dateKey };
    });
    const page = await db.collection(`quickMatchRequests/${uid}/requests`).orderBy('createdAtMs', 'desc').limit(HISTORY_LIMIT).get();
    const history = page.docs.map((doc) => {
      const r = doc.data();
      return { requestId: r.requestId || doc.id, status: r.status, createdAtMs: r.createdAtMs || null,
        host: ['connecting', 'connected', 'completed'].includes(r.status) ? r.acceptedHostIdentity || null : null };
    });
    return { ...balance, history };
  };
  return { summary };
};

module.exports = { createQuickMatchDaily, DAILY_QUICK_MATCH_POLICY };
