'use strict';
// A Consumer's own purchases: Credit packages and VIP plans, newest first,
// including ones still waiting for payment. Only safe fields are returned.
const LIMIT = 100;
const millis = (value) => value?.toMillis?.() ?? (Number.isFinite(value) ? value : null);
const STATUSES = new Set(['pending', 'succeeded', 'failed', 'reversed']);

const createPurchaseHistory = ({ db, HttpsError }) => {
  const list = async (uid, input = {}) => {
    if (input && Object.keys(input).length) throw new HttpsError('invalid-argument', 'Invalid purchase history request.');
    const [credits, vip] = await Promise.all([
      db.collection('paymentAttempts').where('ownerUid', '==', uid).limit(LIMIT).get(),
      db.collection('vipPaymentAttempts').where('ownerUid', '==', uid).limit(LIMIT).get(),
    ]);
    const rows = [
      ...credits.docs.map((doc) => { const a = doc.data(); return { reference: a.reference || doc.id, product: 'credits', credits: a.creditGrant || 0, planId: null, amountMinor: a.amountMinor, currency: a.currency, status: a.status, createdAtMs: millis(a.createdAt) }; }),
      ...vip.docs.map((doc) => { const a = doc.data(); return { reference: a.reference || doc.id, product: 'vip', credits: 0, planId: a.planId || null, durationDays: a.planSnapshot?.durationDays || null, amountMinor: a.amountMinor, currency: a.currency, status: a.status, createdAtMs: millis(a.createdAt) }; }),
    ].map((row) => ({ ...row, status: STATUSES.has(row.status) ? row.status : 'pending' }))
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)).slice(0, LIMIT);
    return { purchases: rows };
  };
  return { list };
};
module.exports = { createPurchaseHistory };
