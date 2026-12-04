process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
process.env.GCLOUD_PROJECT = 'amira-db680';
process.env.GOOGLE_CLOUD_PROJECT = 'amira-db680';
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
initializeApp({ projectId: 'amira-db680' });
(async () => {
  const db = getFirestore();
  console.log('Project:', db.projectId);
  console.log('Emulator:', process.env.FIRESTORE_EMULATOR_HOST);
  for (const uid of ['fAUUkmNE0m5rmLcgtq48heoNQUYT', 'PiBNeK8MU6HSDepncWssFQ8SLqut']) {
    const snap = await db.doc('users/' + uid).get();
    const p = snap.data() || {};
    console.log(JSON.stringify({
      uid,
      exists: snap.exists,
      amiraId: p.amiraId,
      username: p.username,
      isProfileComplete: p.isProfileComplete,
      credits: p.wallet?.creditBalance
    }, null, 2));
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
