'use strict';
// Host cash-out requests. A request moves earnings out of the pending balance
// into a reserved amount, so the same earnings can't be requested twice. An
// admin pays it (mobile money) and marks it paid, or rejects it, which returns
// the earnings to the Host.
const crypto = require('node:crypto');
const { isApprovedHost } = require('./accountRole');

// Placeholders until the owner confirms payout terms.
const PAYOUT_POLICY = Object.freeze({
  creditsPerPesewa: 10, // 1,000 credit equivalents = GH₵1
  minimumCredits: 50000,
  currency: 'GHS',
  networks: Object.freeze(['MTN', 'Telecel', 'AirtelTigo']),
});

const cleanNumber = (value) => String(value || '').replace(/[\s-]/g, '');
const validGhanaNumber = (value) => /^(?:\+?233|0)[235]\d{8}$/.test(cleanNumber(value));

const createHostPayouts = ({ db, FieldValue, HttpsError, policy = PAYOUT_POLICY, createId = () => `payout_${Date.now()}_${crypto.randomBytes(8).toString('hex')}` }) => {
  const fail = (code, message) => { throw new HttpsError(code, message); };
  const summary = (id, data) => ({ id, status: data.status, credits: data.credits, amountMinor: data.amountMinor, currency: data.currency,
    network: data.method?.network, numberLast4: cleanNumber(data.method?.number).slice(-4), createdAtMs: data.createdAt?.toMillis?.() || null,
    resolvedAtMs: data.resolvedAt?.toMillis?.() || null, note: data.note || null });

  const terms = () => ({ creditsPerPesewa: policy.creditsPerPesewa, minimumCredits: policy.minimumCredits, currency: policy.currency, networks: [...policy.networks] });

  const request = async (uid, input = {}) => {
    const credits = input.credits, method = input.method || {};
    if (!Number.isSafeInteger(credits) || credits <= 0) fail('invalid-argument', 'Enter a whole number of credits.');
    if (credits < policy.minimumCredits) fail('failed-precondition', `The minimum cash-out is ${policy.minimumCredits} credits.`);
    if (!policy.networks.includes(method.network)) fail('invalid-argument', 'Choose a mobile money network.');
    if (!validGhanaNumber(method.number)) fail('invalid-argument', 'Enter a valid Ghana mobile money number.');
    const accountName = String(method.accountName || '').trim().slice(0, 80);
    if (accountName.length < 2) fail('invalid-argument', 'Enter the name on the mobile money account.');
    const id = createId();
    return db.runTransaction(async (tx) => {
      const userRef = db.doc(`users/${uid}`), earningsRef = db.doc(`hostEarnings/${uid}`), payoutRef = db.doc(`hostPayouts/${id}`), openRef = db.doc(`hostPayoutLocks/${uid}`);
      const [user, earnings, open] = await Promise.all([tx.get(userRef), tx.get(earningsRef), tx.get(openRef)]);
      if (!user.exists || !isApprovedHost(user.data())) fail('permission-denied', 'Only approved Hosts can cash out.');
      if (open.exists && open.data().payoutId) fail('failed-precondition', 'You already have a cash-out request in progress.');
      const pending = earnings.data()?.pendingCreditsEquivalent || 0;
      if (credits > pending) fail('failed-precondition', 'That is more than your available earnings.');
      const now = FieldValue.serverTimestamp();
      const payout = { hostUid: uid, credits, amountMinor: Math.floor(credits / policy.creditsPerPesewa), currency: policy.currency, status: 'requested',
        method: { type: 'mobile_money', network: method.network, number: cleanNumber(method.number), accountName }, createdAt: now, updatedAt: now, version: 1 };
      tx.set(earningsRef, { pendingCreditsEquivalent: pending - credits, reservedForPayoutCreditsEquivalent: (earnings.data()?.reservedForPayoutCreditsEquivalent || 0) + credits, updatedAt: now }, { merge: true });
      tx.create(payoutRef, payout);
      tx.set(openRef, { payoutId: id, updatedAt: now });
      return { ...summary(id, payout), createdAtMs: null };
    });
  };

  const list = async (uid) => {
    const page = await db.collection('hostPayouts').where('hostUid', '==', uid).orderBy('createdAt', 'desc').limit(20).get();
    return { payouts: page.docs.map((item) => summary(item.id, item.data())) };
  };

  // Host cancels, or admin rejects: earnings go back to pending.
  const release = async (payoutId, { actorUid, admin = false, note = null, status }) => db.runTransaction(async (tx) => {
    const payoutRef = db.doc(`hostPayouts/${payoutId}`), payout = await tx.get(payoutRef);
    if (!payout.exists) fail('not-found', 'Cash-out request not found.');
    const data = payout.data();
    if (!admin && data.hostUid !== actorUid) fail('permission-denied', 'This cash-out belongs to another account.');
    if (data.status !== 'requested') fail('failed-precondition', 'This cash-out can no longer be changed.');
    const earningsRef = db.doc(`hostEarnings/${data.hostUid}`), earnings = await tx.get(earningsRef), now = FieldValue.serverTimestamp();
    tx.set(earningsRef, { pendingCreditsEquivalent: (earnings.data()?.pendingCreditsEquivalent || 0) + data.credits,
      reservedForPayoutCreditsEquivalent: Math.max(0, (earnings.data()?.reservedForPayoutCreditsEquivalent || 0) - data.credits), updatedAt: now }, { merge: true });
    tx.update(payoutRef, { status, note, resolvedAt: now, updatedAt: now });
    tx.delete(db.doc(`hostPayoutLocks/${data.hostUid}`));
    return { id: payoutId, status };
  });
  const cancel = (uid, input = {}) => release(String(input.payoutId || ''), { actorUid: uid, status: 'cancelled' });
  const reject = (payoutId, note) => release(payoutId, { admin: true, note: note || 'Rejected', status: 'rejected' });

  // Admin confirms the mobile money transfer was sent.
  const markPaid = async (payoutId, providerReference) => db.runTransaction(async (tx) => {
    const payoutRef = db.doc(`hostPayouts/${payoutId}`), payout = await tx.get(payoutRef);
    if (!payout.exists) fail('not-found', 'Cash-out request not found.');
    const data = payout.data();
    if (data.status === 'paid') return { id: payoutId, status: 'paid', idempotent: true };
    if (data.status !== 'requested') fail('failed-precondition', 'Only requested cash-outs can be paid.');
    const earningsRef = db.doc(`hostEarnings/${data.hostUid}`), earnings = await tx.get(earningsRef), now = FieldValue.serverTimestamp();
    tx.set(earningsRef, { reservedForPayoutCreditsEquivalent: Math.max(0, (earnings.data()?.reservedForPayoutCreditsEquivalent || 0) - data.credits),
      paidOutCreditsEquivalent: (earnings.data()?.paidOutCreditsEquivalent || 0) + data.credits, updatedAt: now }, { merge: true });
    tx.update(payoutRef, { status: 'paid', providerReference: providerReference || null, resolvedAt: now, updatedAt: now });
    tx.delete(db.doc(`hostPayoutLocks/${data.hostUid}`));
    return { id: payoutId, status: 'paid', idempotent: false };
  });

  return { terms, request, list, cancel, reject, markPaid };
};

module.exports = { createHostPayouts, PAYOUT_POLICY, validGhanaNumber };
