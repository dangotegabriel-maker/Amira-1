// Run against an isolated emulator loaded with firestore.rules on port 8189:
// node src/services/__tests__/socialHubRules.emulator.cjs
const assert = require('node:assert/strict');
const { initializeApp, deleteApp } = require('firebase/app');
const { getFirestore, connectFirestoreEmulator, doc, setDoc, getDoc, addDoc, collection, serverTimestamp } = require('firebase/firestore');

const projectId = 'demo-amira-socialhub';
const apps = [];
const client = (uid) => {
  const app = initializeApp({ projectId, apiKey: 'emulator-only' }, uid || 'anonymous');
  apps.push(app);
  const db = getFirestore(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8189, uid ? { mockUserToken: { sub: uid, user_id: uid } } : {});
  return db;
};
const denied = async (promise) => assert.equal((await promise.then(() => null, (error) => error)).code, 'permission-denied');

(async () => {
  const alice = client('alice'), bob = client('bob'), anon = client();
  const prefs = (db, owner, id) => doc(db, 'users', owner, 'conversationPrefs', id);
  await setDoc(prefs(alice, 'alice', 'alice__bob'), { pinned: true, muted: false, clearedAtMs: 5, updatedAt: serverTimestamp() });
  assert.equal((await getDoc(prefs(alice, 'alice', 'alice__bob'))).data().pinned, true);
  await denied(getDoc(prefs(bob, 'alice', 'alice__bob')));
  await denied(setDoc(prefs(bob, 'alice', 'alice__bob'), { pinned: false, updatedAt: serverTimestamp() }));
  await denied(setDoc(prefs(alice, 'alice', 'bob__carol'), { pinned: true, updatedAt: serverTimestamp() }));
  await denied(setDoc(prefs(alice, 'alice', 'alice__bob'), { pinned: 'yes', updatedAt: serverTimestamp() }));
  await denied(setDoc(prefs(alice, 'alice', 'alice__bob'), { pinned: true, unreadCounts: {}, updatedAt: serverTimestamp() }));

  const ticket = { uid: 'alice', category: 'call', message: 'My call dropped twice.', contactConsent: true, status: 'open', createdAt: serverTimestamp() };
  const ref = await addDoc(collection(alice, 'supportTickets'), ticket);
  assert.equal((await getDoc(doc(alice, 'supportTickets', ref.id))).data().category, 'call');
  await denied(getDoc(doc(bob, 'supportTickets', ref.id)));
  await denied(addDoc(collection(bob, 'supportTickets'), ticket));
  await denied(addDoc(collection(alice, 'supportTickets'), { ...ticket, status: 'resolved' }));
  await denied(addDoc(collection(alice, 'supportTickets'), { ...ticket, message: 'short' }));
  await denied(addDoc(collection(anon, 'supportTickets'), ticket));

  await denied(getDoc(doc(alice, 'accountDeletionRequests', 'alice')));
  await denied(setDoc(doc(alice, 'accountDeletionRequests', 'alice'), { status: 'pending' }));
  console.log('socialHub rules: all checks passed');
})().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => Promise.all(apps.map(deleteApp)));
