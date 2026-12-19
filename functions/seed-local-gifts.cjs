'use strict';
// Writes the starter Gift catalogue to the LOCAL Firestore emulator only.
// Run from the functions folder while emulators are running:
//   node seed-local-gifts.cjs
// The emulator already falls back to this catalogue when none is saved; seed
// it when you want to edit names or prices in the Emulator UI.
const net = require('node:net');

const HOST = '127.0.0.1';
const PORT = 8080;
const PROJECT = process.env.GCLOUD_PROJECT || 'amira-db680';

async function main() {
  process.env.FIRESTORE_EMULATOR_HOST = `${HOST}:${PORT}`;
  process.env.GCLOUD_PROJECT = PROJECT;
  process.env.GOOGLE_CLOUD_PROJECT = PROJECT;
  await new Promise((resolve, reject) => {
    const socket = net.connect(PORT, HOST);
    socket.once('connect', () => { socket.destroy(); resolve(); });
    socket.once('error', reject);
    socket.setTimeout(3000, () => { socket.destroy(); reject(new Error('Local Firestore emulator unavailable.')); });
  });
  const { initializeApp } = require('firebase-admin/app');
  const { getFirestore } = require('firebase-admin/firestore');
  const { config } = require('./src/giftDomain');
  const { starterGiftConfig } = require('./src/giftCatalog');
  initializeApp({ projectId: PROJECT });
  const value = starterGiftConfig();
  config(value);
  await getFirestore().doc('giftConfig/current').set(value);
  console.log(`${value.gifts.length} Gifts written to the local emulator.`);
}

main().catch((error) => { console.error('SEED FAILED:', error.message); process.exitCode = 1; });
