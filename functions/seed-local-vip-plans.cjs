'use strict';
// Writes starter VIP plans to the LOCAL Firestore emulator only.
// Run from the functions folder while emulators are running:
//   node seed-local-vip-plans.cjs
// Prices are placeholders in pesewas (GH₵15, GH₵30, GH₵90).
const net = require('node:net');

const HOST = '127.0.0.1';
const PORT = 8080;
const PROJECT = process.env.GCLOUD_PROJECT || 'amira-db680';

const plan = (planId, durationDays, amountMinor, displayOrder) => ({
  planId, durationDays, enabled: true, currency: 'GHS', amountMinor, displayOrder,
  policyVersion: 'vip-local-v1', messagingDiscountPolicyVersion: null, callDiscountPolicyVersion: null, rewardPolicyVersion: null,
});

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
  const { planConfig } = require('./src/vipDomain');
  initializeApp({ projectId: PROJECT });
  const config = { enabled: true, version: 'local-v1', plans: [
    plan('vip_3_day', 3, 1500, 0), plan('vip_7_day', 7, 3000, 1), plan('vip_30_day', 30, 9000, 2),
  ] };
  planConfig(config);
  await getFirestore().doc('vipConfig/current').set(config);
  console.log('VIP plans written to the local emulator.');
}

main().catch((error) => { console.error('SEED FAILED:', error.message); process.exitCode = 1; });
