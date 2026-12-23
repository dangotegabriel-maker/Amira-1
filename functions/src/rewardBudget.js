'use strict';
// The monthly pool that pays cash rewards (bonus Credits) to hosts.
// Pool for a month = poolBasisPoints of the commission Amira earned the month
// before (default 5%). The first month uses firstMonthPoolCredits. When the
// pool runs out, a reward pays what is left (possibly nothing) and the caller
// falls back to a free prize. Everything is set in rewardBudgetConfig/current.

const DEFAULT_CONFIG = Object.freeze({ enabled: true, poolBasisPoints: 500, firstMonthPoolCredits: 1000000 });
const monthKey = (ms) => new Date(ms).toISOString().slice(0, 7);
const previousMonthKey = (key) => { const [y, m] = key.split('-').map(Number); const d = new Date(Date.UTC(y, m - 2, 1)); return d.toISOString().slice(0, 7); };
const int = (v) => (Number.isSafeInteger(v) && v > 0 ? v : 0);
const configOf = (raw = {}) => {
  const c = { ...DEFAULT_CONFIG, ...(raw || {}) };
  return { enabled: c.enabled !== false, poolBasisPoints: Math.min(10000, int(c.poolBasisPoints)), firstMonthPoolCredits: int(c.firstMonthPoolCredits) };
};

// Pure: the pool for a new month from last month's commission.
const poolFor = ({ accruedNow, previous, config }) => {
  if (!config.enabled) return 0;
  if (!previous || !Number.isSafeInteger(previous.accruedAtStart)) return config.firstMonthPoolCredits;
  const commission = Math.max(0, int(accruedNow) - previous.accruedAtStart);
  return Math.floor((commission * config.poolBasisPoints) / 10000);
};

const createRewardBudget = ({ db, FieldValue }) => {
  const refs = (key) => ({ month: db.doc(`rewardBudgets/${key}`), previous: db.doc(`rewardBudgets/${previousMonthKey(key)}`),
    config: db.doc('rewardBudgetConfig/current'), revenue: db.doc('platformRevenue/creditsEquivalent') });

  // Call inside a transaction before any write. Returns a handle for spend/commit.
  const read = async (tx, nowMs) => {
    const key = monthKey(nowMs), r = refs(key);
    const [month, previous, config, revenue] = await Promise.all([tx.get(r.month), tx.get(r.previous), tx.get(r.config), tx.get(r.revenue)]);
    const accruedNow = int(revenue.data()?.accruedCreditsEquivalent);
    const state = month.exists ? { ...month.data(), isNew: false }
      : { month: key, poolCredits: poolFor({ accruedNow, previous: previous.data(), config: configOf(config.data()) }), spentCredits: 0, accruedAtStart: accruedNow, isNew: true };
    return { key, ref: r.month, state, spent: 0 };
  };
  // Takes up to `credits` from the pool and returns how much was granted.
  const spend = (handle, credits) => {
    const left = Math.max(0, int(handle.state.poolCredits) - int(handle.state.spentCredits) - handle.spent);
    const granted = Math.min(left, int(credits));
    handle.spent += granted;
    return granted;
  };
  const commit = (tx, handle) => {
    if (!handle.state.isNew && !handle.spent) return;
    const { isNew, ...state } = handle.state;
    tx.set(handle.ref, { ...state, spentCredits: int(state.spentCredits) + handle.spent, updatedAt: FieldValue.serverTimestamp() });
  };
  // Credits a host reward to Earnings (same balance hosts cash out from) with a ledger entry.
  // Read hostEarnings/{uid} first and pass its snapshot data.
  const payHost = (tx, { hostUid, credits, reason, sourceId, earnings }) => {
    if (!int(credits)) return 0;
    tx.set(db.doc(`hostEarnings/${hostUid}`), { hostUid,
      pendingCreditsEquivalent: int(earnings?.pendingCreditsEquivalent) + credits,
      rewardCreditsEquivalent: int(earnings?.rewardCreditsEquivalent) + credits, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    tx.create(db.doc(`hostRewardPayouts/${sourceId}`), { hostUid, credits, reason, sourceId, accountingUnit: 'credits_equivalent', createdAt: FieldValue.serverTimestamp() });
    return credits;
  };
  return { read, spend, commit, payHost };
};

module.exports = { createRewardBudget, poolFor, configOf, monthKey, previousMonthKey, DEFAULT_CONFIG };
