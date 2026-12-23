'use strict';
// In-app notices plus phone push, for hosts and members alike.
// notify(uid, type, title, body, data) always writes users/{uid}/notices/{id}
// and sends a push when the phone registered a token, the type is not muted,
// and reminder limits allow it. Reminder types share 2 pushes a day per person
// and stay quiet from 23:00 to 08:00 GMT (the notice is still written).

const REMINDER_TYPES = new Set(['host_streak', 'host_level', 'host_medal', 'host_league', 'member_streak', 'member_reward']);
const MAX_REMINDERS_PER_DAY = 2;
const QUIET_FROM_HOUR = 23, QUIET_UNTIL_HOUR = 8;
const MAX_TOKENS = 3;
const TOKEN = /^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]{10,200}\]$/;
const ID = /^[A-Za-z0-9_-]{1,128}$/;
const TYPE = /^[a-z][a-z0-9_]{1,40}$/;
const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

const dateKey = (ms) => new Date(ms).toISOString().slice(0, 10);
const quietHour = (ms) => { const h = new Date(ms).getUTCHours(); return h >= QUIET_FROM_HOUR || h < QUIET_UNTIL_HOUR; };

// Pure: should this notice also go to the phone?
const pushDecision = ({ prefs, type, nowMs }) => {
  const tokens = Array.isArray(prefs?.tokens) ? prefs.tokens.filter((t) => TOKEN.test(t)) : [];
  if (!tokens.length) return { push: false, reason: 'no_token' };
  if (prefs?.muted?.[type] === true) return { push: false, reason: 'muted' };
  if (!REMINDER_TYPES.has(type)) return { push: true, tokens, reminder: false };
  if (quietHour(nowMs)) return { push: false, reason: 'quiet_hours' };
  const used = prefs?.reminders?.dateKey === dateKey(nowMs) ? prefs.reminders.count || 0 : 0;
  if (used >= MAX_REMINDERS_PER_DAY) return { push: false, reason: 'daily_limit' };
  return { push: true, tokens, reminder: true, used };
};

const createNotifications = ({ db, FieldValue, HttpsError, fetchImpl = (...a) => fetch(...a), now = () => Date.now() }) => {
  const prefsRef = (uid) => db.doc(`pushTokens/${uid}`);
  const fail = (code, message) => { throw new HttpsError(code, message); };
  const auth = (uid) => { if (typeof uid !== 'string' || !ID.test(uid)) fail('unauthenticated', 'Sign in required.'); };

  const registerToken = async (uid, input = {}) => {
    auth(uid);
    if (!input || typeof input.token !== 'string' || !TOKEN.test(input.token)) fail('invalid-argument', 'Invalid push token.');
    return db.runTransaction(async (tx) => {
      const snap = await tx.get(prefsRef(uid));
      const tokens = [input.token, ...((snap.data()?.tokens || []).filter((t) => t !== input.token))].slice(0, MAX_TOKENS);
      tx.set(prefsRef(uid), { uid, tokens, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
      return { registered: true };
    });
  };
  const removeToken = async (uid, input = {}) => {
    auth(uid);
    return db.runTransaction(async (tx) => {
      const snap = await tx.get(prefsRef(uid));
      if (snap.exists) tx.set(prefsRef(uid), { tokens: (snap.data().tokens || []).filter((t) => t !== input?.token), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
      return { removed: true };
    });
  };
  const preferences = async (uid) => { auth(uid); const snap = await prefsRef(uid).get(); return { muted: snap.data()?.muted || {}, hasToken: (snap.data()?.tokens || []).length > 0 }; };
  const setMuted = async (uid, input = {}) => {
    auth(uid);
    if (!input || typeof input.type !== 'string' || !TYPE.test(input.type) || typeof input.muted !== 'boolean') fail('invalid-argument', 'Invalid preference.');
    await prefsRef(uid).set({ uid, muted: { [input.type]: input.muted }, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    return preferences(uid);
  };

  const sendPush = async (uid, tokens, message) => {
    try {
      const response = await fetchImpl(EXPO_PUSH_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(tokens.map((to) => ({ to, sound: 'default', channelId: 'default', ...message }))) });
      const result = await response.json().catch(() => null);
      const dead = (result?.data || []).map((r, i) => (r?.details?.error === 'DeviceNotRegistered' ? tokens[i] : null)).filter(Boolean);
      if (dead.length) await prefsRef(uid).set({ tokens: tokens.filter((t) => !dead.includes(t)) }, { merge: true });
      return { sent: true, removed: dead.length };
    } catch (error) { console.warn('push send failed', uid, error?.message); return { sent: false }; }
  };

  // data.key (optional) makes the notice idempotent: the same key is written and pushed once.
  const notify = async (uid, type, title, body, data = {}) => {
    if (typeof uid !== 'string' || !ID.test(uid) || typeof type !== 'string' || !TYPE.test(type) || typeof title !== 'string' || !title || typeof body !== 'string') return { written: false };
    const key = typeof data?.key === 'string' && ID.test(data.key) ? data.key : null;
    const noticeRef = key ? db.doc(`users/${uid}/notices/${type}_${key}`) : db.collection(`users/${uid}/notices`).doc();
    const nowMs = now();
    const decision = await db.runTransaction(async (tx) => {
      const [prefs, existing] = await Promise.all([tx.get(prefsRef(uid)), key ? tx.get(noticeRef) : null]);
      if (existing?.exists) return { duplicate: true };
      const d = pushDecision({ prefs: prefs.data(), type, nowMs });
      tx.set(noticeRef, { type, title: title.slice(0, 120), body: body.slice(0, 400), data: { ...data }, isRead: false, pushed: d.push, createdAt: FieldValue.serverTimestamp() });
      if (d.push && d.reminder) tx.set(prefsRef(uid), { reminders: { dateKey: dateKey(nowMs), count: d.used + 1 } }, { merge: true });
      return d;
    });
    if (decision.duplicate) return { written: false, duplicate: true };
    if (!decision.push) return { written: true, pushed: false, reason: decision.reason };
    const sent = await sendPush(uid, decision.tokens, { title, body, data: { type, ...data } });
    return { written: true, pushed: sent.sent };
  };

  return { notify, registerToken, removeToken, preferences, setMuted, sendPush };
};

module.exports = { createNotifications, pushDecision, REMINDER_TYPES, MAX_REMINDERS_PER_DAY, quietHour, TOKEN };
