// Run against an isolated emulator loaded with firestore.rules on port 8189:
// node src/services/__tests__/storyRules.emulator.cjs
const assert = require('node:assert/strict');
const { initializeApp, deleteApp } = require('firebase/app');
const { getFirestore, connectFirestoreEmulator, doc, updateDoc } = require('firebase/firestore');

const projectId = 'demo-amira-stories';
const seed = async () => {
  const fields = { uid: { stringValue: 'alice' }, role: { stringValue: 'host' }, bio: { stringValue: 'hi' }, hostStatus: { mapValue: { fields: { isApproved: { booleanValue: true } } } }, stories: { arrayValue: { values: [] } }, ...Object.fromEntries(['wallet', 'earnings', 'vip', 'profileViewStats', 'referralStats'].map((key) => [key, { mapValue: { fields: {} } }])) };
  const response = await fetch(`http://127.0.0.1:8189/v1/projects/${projectId}/databases/(default)/documents/users/alice`, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields }) });
  assert.equal(response.ok, true);
};
(async () => {
  await seed();
  const app = initializeApp({ projectId, apiKey: 'emulator-only' }, 'alice');
  const db = getFirestore(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8189, { mockUserToken: { sub: 'alice', user_id: 'alice' } });
  const ref = doc(db, 'users', 'alice');
  await updateDoc(ref, { bio: 'updated' });
  const denied = async (promise) => assert.equal((await promise.then(() => null, (error) => error)).code, 'permission-denied');
  await denied(updateDoc(ref, { stories: [{ uri: 'https://x', visibility: 'public', expiresAt: new Date(Date.now() + 9e12) }] }));
  await denied(updateDoc(ref, { moments: [{ uri: 'https://x', visibility: 'public' }] }));
  console.log('story rules: all checks passed');
  await deleteApp(app);
  process.exit(0);
})().catch((error) => { console.error(error); process.exit(1); });
