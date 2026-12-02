'use strict';
// Recharge offers. A Consumer's first verified Credit purchase earns a one-time
// bonus on top of the Credits they bought. Bonus Credits are granted through the
// normal bonus ledger, so they are idempotent and auditable.
const { isConsumer } = require('./accountRole');

const FIRST_RECHARGE_POLICY = Object.freeze({ bonusPercent: 30, maxBonusCredits: 300 }); // placeholders

const bonusFor = (credits, policy = FIRST_RECHARGE_POLICY) =>
  Math.max(0, Math.min(policy.maxBonusCredits, Math.floor((Number(credits) || 0) * policy.bonusPercent / 100)));

// Extra Credits each package gives compared with the smallest package's rate.
const packageBonusPercent = (packages) => {
  const rated = packages.filter((p) => p.amountMinor > 0 && p.credits > 0);
  if (!rated.length) return packages;
  const base = Math.min(...rated.map((p) => p.credits / p.amountMinor));
  return packages.map((p) => {
    const extra = p.amountMinor > 0 ? Math.floor(((p.credits / p.amountMinor) / base - 1) * 100 + 1e-9) : 0;
    return extra > 0 ? { ...p, bonusPercent: extra } : p;
  });
};

const createOffers = ({ db, creditService, policy = FIRST_RECHARGE_POLICY }) => {
  const rechargeCount = async (uid) =>
    (await db.collection(`creditWallets/${uid}/ledger`).where('type', '==', 'recharge').limit(2).get()).size;

  const status = async (uid) => {
    const user = await db.doc(`users/${uid}`).get();
    const eligible = user.exists && isConsumer(user.data()) && !user.data().isDemo && (await rechargeCount(uid)) === 0;
    return { firstRecharge: { eligible, bonusPercent: policy.bonusPercent, maxBonusCredits: policy.maxBonusCredits } };
  };

  // Called when a recharge ledger entry is created.
  const onRecharge = async (uid, credits) => {
    if ((await rechargeCount(uid)) !== 1) return { skipped: true };
    const bonus = bonusFor(credits, policy);
    if (!bonus) return { skipped: true };
    const result = await creditService.grantBonus(uid, { eventId: `first_recharge_${uid}`, credits: bonus, source: 'first_recharge' });
    return { granted: !result.idempotent, credits: bonus };
  };

  return { status, onRecharge };
};

module.exports = { createOffers, FIRST_RECHARGE_POLICY, bonusFor, packageBonusPercent };
