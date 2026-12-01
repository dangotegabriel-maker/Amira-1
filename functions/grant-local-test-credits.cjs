'use strict';

const net = require('node:net');

const HOST = '127.0.0.1';
const PORT = 8080;
const PROJECT = 'amira-db680';
const UID = 'PiBNeK8MU6HSDepncWssFQ8SLqut';
const EVENT_ID = 'local_test_2000_amr_164877_20261107';

async function main() {
  // Explicitly configure the local emulator, never a cloud endpoint.
  process.env.FIRESTORE_EMULATOR_HOST = `${HOST}:${PORT}`;
  process.env.GCLOUD_PROJECT = PROJECT;
  process.env.GOOGLE_CLOUD_PROJECT = PROJECT;

  await new Promise((resolve, reject) => {
    const socket = net.connect(PORT, HOST);
    socket.once('connect', () => {
      socket.destroy();
      resolve();
    });
    socket.once('error', reject);
    socket.setTimeout(3000, () => {
      socket.destroy();
      reject(new Error('Local Firestore emulator unavailable.'));
    });
  });

  const { initializeApp } = require('firebase-admin/app');
  const { getFirestore, FieldValue } = require('firebase-admin/firestore');
  const { HttpsError } = require('firebase-functions/v2/https');
  const { createCreditService } = require('./src/creditService');

  initializeApp({ projectId: PROJECT });
  const db = getFirestore();

  const user = await db.doc(`users/${UID}`).get();
  if (!user.exists) throw new Error('Consumer account not found.');

  const profile = user.data();
  const amiraId = String(profile.amiraId || '').replace(/^AMR-/i, '');

  if (amiraId !== '164877') {
    throw new Error('AMIRA ID mismatch. No credits granted.');
  }

  const service = createCreditService({
    db,
    FieldValue,
    HttpsError,
    packages: {},
  });

  const result = await service.grantBonus(UID, {
    eventId: EVENT_ID,
    credits: 2000,
    source: 'local_emulator_testing',
  });

  const wallet = await service.wallet(UID);
  const ledger = await db.doc(
    `creditWallets/${UID}/ledger/bonus_${EVENT_ID}`
  ).get();

  console.log(JSON.stringify({
    account: UID,
    amiraId: profile.amiraId,
    grantedNow: !result.idempotent,
    alreadyGranted: result.idempotent,
    totalCredits: wallet.totalCredits,
    ledgerRecorded: ledger.exists,
    eventId: EVENT_ID,
  }, null, 2));
}

main().catch(error => {
  console.error('GRANT FAILED:', error.message);
  process.exitCode = 1;
});

