'use strict';
// Recharge offers. A Consumer's first verified Credit purchase earns a one-time
// bonus on top of the Credits they bought. Bonus Credits are granted through the
// normal bonus ledger, so they are idempotent and auditable.
//
// Flash sales: an admin writes config/flashSale = { id, bonusPercent,
// maxBonusCredits, startsAt, endsAt }. While it runs, a Consumer's first
// recharge inside the window earns that extra bonus once per sale. The window
// is checked on the server, so the app's countdown can never extend it.
const { isConsumer } = require('./accountRole');

const FIRST_RECHARGE_POLICY = Object.freeze({ bonusPercent: 30, maxBonusCredits: 30000 }); // placeholders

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

const toMs = (value) => {
  if (value == null) return NaN;
  if (typeof value === 'number') return value;
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (value instanceof Date) return value.getTime();
  return Date.parse(value);
};

// Returns the running sale, or null when the config is missing, invalid or outside its window.
const activeFlashSale = (data, nowMs) => {
  if (!data || data.active === false) return null;
  const bonusPercent = Number(data.bonusPercent), maxBonusCredits = Number(data.maxBonusCredits);
  const startsAtMs = toMs(data.startsAt), endsAtMs = toMs(data.endsAt);
  if (!Number.isInteger(bonusPercent) || bonusPercent < 1 || bonusPercent > 100) return null;
  if (!Number.isInteger(maxBonusCredits) || maxBonusCredits < 1) return null;
  if (!Number.isFinite(startsAtMs) || !Number.isFinite(endsAtMs) || endsAtMs <= startsAtMs) return null;
  if (nowMs < startsAtMs || nowMs >= endsAtMs) return null;
  const id = typeof data.id === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(data.id) ? data.id : String(endsAtMs);
  return { id, bonusPercent, maxBonusCredits, endsAtMs };
};

const createOffers = ({ db, creditService, policy = FIRST_RECHARGE_POLICY, now = () => Date.now() }) => {
  const rechargeCount = async (uid) =>
    (await db.collection(`creditWallets/${uid}/ledger`).where('type', '==', 'recharge').limit(2).get()).size;

  const flashEventId = (sale, uid) => `flash_${sale.id}_${uid}`;
  const currentFlashSale = async (atMs = now()) => {
    const snap = await db.doc('config/flashSale').get();
    return activeFlashSale(snap.exists ? snap.data() : null, atMs);
  };

  const status = async (uid) => {
    const user = await db.doc(`users/${uid}`).get();
    const consumer = user.exists && isConsumer(user.data()) && !user.data().isDemo;
    const eligible = consumer && (await rechargeCount(uid)) === 0;
    let flashSale = null;
    if (consumer) {
      const sale = await currentFlashSale();
      if (sale && !(await db.doc(`creditWallets/${uid}/ledger/bonus_${flashEventId(sale, uid)}`).get()).exists) {
        flashSale = { bonusPercent: sale.bonusPercent, maxBonusCredits: sale.maxBonusCredits, endsAtMs: sale.endsAtMs };
      }
    }
    return { firstRecharge: { eligible, bonusPercent: policy.bonusPercent, maxBonusCredits: policy.maxBonusCredits }, flashSale };
  };

  // Called when a recharge ledger entry is created. atMs is when the recharge was recorded.
  const onRechargeFlash = async (uid, credits, atMs = now()) => {
    const sale = await currentFlashSale(atMs);
    if (!sale) return { skipped: true };
    const bonus = bonusFor(credits, sale);
    if (!bonus) return { skipped: true };
    const result = await creditService.grantBonus(uid, { eventId: flashEventId(sale, uid), credits: bonus, source: 'flash_sale' });
    return { granted: !result.idempotent, credits: bonus };
  };

  // Called when a recharge ledger entry is created.
  const onRecharge = async (uid, credits) => {
    if ((await rechargeCount(uid)) !== 1) return { skipped: true };
    const bonus = bonusFor(credits, policy);
    if (!bonus) return { skipped: true };
    const result = await creditService.grantBonus(uid, { eventId: `first_recharge_${uid}`, credits: bonus, source: 'first_recharge' });
    return { granted: !result.idempotent, credits: bonus };
  };

  return { status, onRecharge, onRechargeFlash };
};

module.exports = { createOffers, FIRST_RECHARGE_POLICY, bonusFor, packageBonusPercent, activeFlashSale };
