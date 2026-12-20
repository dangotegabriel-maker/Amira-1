'use strict';
// Invite & Earn. A new Consumer enters a friend's Amira ID within their first
// week. When that new Consumer completes their first verified Credit purchase,
// the friend receives bonus Credits once.
const { validAmiraId } = require('./amiraIdDomain');
const { isConsumer } = require('./accountRole');

const REFERRAL_POLICY = Object.freeze({ rewardCredits: 5000, joinWindowDays: 7 }); // placeholders
const DAY_MS = 24 * 60 * 60 * 1000;
const millis = (value) => value?.toMillis?.() ?? (value instanceof Date ? value.getTime() : null);

const createReferrals = ({ db, FieldValue, HttpsError, creditService, policy = REFERRAL_POLICY, clock = () => Date.now() }) => {
  const fail = (code, message) => { throw new HttpsError(code, message); };

  const summary = async (uid) => {
    const [user, mine, invited] = await Promise.all([
      db.doc(`users/${uid}`).get(), db.doc(`referrals/${uid}`).get(),
      db.collection('referrals').where('referrerUid', '==', uid).limit(200).get(),
    ]);
    if (!user.exists) fail('not-found', 'Account unavailable.');
    const created = millis(user.data().createdAt);
    const canEnterCode = !mine.exists && isConsumer(user.data()) && created != null && clock() - created <= policy.joinWindowDays * DAY_MS;
    return {
      code: validAmiraId(user.data().amiraId) ? user.data().amiraId : null,
      rewardCredits: policy.rewardCredits,
      invited: invited.size,
      rewarded: invited.docs.filter((doc) => doc.data().status === 'rewarded').length,
      earnedCredits: invited.docs.filter((doc) => doc.data().status === 'rewarded').length * policy.rewardCredits,
      canEnterCode,
      enteredCode: mine.exists ? mine.data().code : null,
    };
  };

  const apply = async (uid, input = {}) => {
    const code = String(input.code || '').trim().toUpperCase().replace(/^AMR-?/, 'AMR-');
    if (!validAmiraId(code)) fail('invalid-argument', 'Enter an Amira ID like AMR-123456.');
    return db.runTransaction(async (tx) => {
      const userRef = db.doc(`users/${uid}`), referralRef = db.doc(`referrals/${uid}`), idRef = db.doc(`amiraIds/${code}`);
      const [user, existing, owner] = await Promise.all([tx.get(userRef), tx.get(referralRef), tx.get(idRef)]);
      if (!user.exists || !isConsumer(user.data()) || user.data().isDemo) fail('permission-denied', 'Invite codes are for new members.');
      if (existing.exists) fail('already-exists', 'You already used an invite code.');
      const created = millis(user.data().createdAt);
      if (created == null || clock() - created > policy.joinWindowDays * DAY_MS) fail('failed-precondition', `Invite codes can only be used in your first ${policy.joinWindowDays} days.`);
      if (!owner.exists) fail('not-found', 'No member has that Amira ID.');
      const referrerUid = owner.data().uid;
      if (referrerUid === uid) fail('invalid-argument', 'You cannot use your own Amira ID.');
      const referrer = await tx.get(db.doc(`users/${referrerUid}`));
      if (!referrer.exists || referrer.data().isDemo) fail('not-found', 'No member has that Amira ID.');
      tx.create(referralRef, { refereeUid: uid, referrerUid, code, status: 'pending', createdAt: FieldValue.serverTimestamp(), version: 1 });
      return { status: 'pending', rewardCredits: policy.rewardCredits };
    });
  };

  // Called when a recharge ledger entry is created for refereeUid.
  const onPurchase = async (refereeUid) => {
    const ref = db.doc(`referrals/${refereeUid}`), snap = await ref.get();
    if (!snap.exists || snap.data().status !== 'pending') return { skipped: true };
    const referrerUid = snap.data().referrerUid, referrer = await db.doc(`users/${referrerUid}`).get();
    if (!referrer.exists || !isConsumer(referrer.data()) || referrer.data().isDemo) {
      await ref.update({ status: 'not_eligible', updatedAt: FieldValue.serverTimestamp() });
      return { skipped: true };
    }
    await creditService.grantBonus(referrerUid, { eventId: `referral_${refereeUid}`, credits: policy.rewardCredits, source: 'referral' });
    await ref.update({ status: 'rewarded', rewardedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
    return { rewarded: true };
  };

  return { summary, apply, onPurchase };
};

module.exports = { createReferrals, REFERRAL_POLICY };
