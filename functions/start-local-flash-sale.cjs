'use strict';
// Starts (or ends) a flash sale in the LOCAL Firestore emulator only.
// Run from the functions folder while emulators are running:
//   node start-local-flash-sale.cjs 20 500 2     -> +20% bonus, up to 500 Credits, for 2 hours
//   node start-local-flash-sale.cjs stop         -> ends the sale now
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
  const { activeFlashSale } = require('./src/offers');
  initializeApp({ projectId: PROJECT });
  const ref = getFirestore().doc('config/flashSale');
  if (process.argv[2] === 'stop') { await ref.set({ active: false }, { merge: true }); console.log('Flash sale ended.'); return; }
  const [percent = '20', cap = '500', hours = '2'] = process.argv.slice(2);
  const now = Date.now();
  const sale = { id: `sale_${now}`, active: true, bonusPercent: Number(percent), maxBonusCredits: Number(cap), startsAt: now, endsAt: now + Number(hours) * 3600000 };
  if (!activeFlashSale(sale, now)) throw new Error('Use a bonus of 1-100%, a cap of at least 1 Credit and a positive number of hours.');
  await ref.set(sale);
  console.log(`Flash sale running: +${sale.bonusPercent}% bonus Credits (up to ${sale.maxBonusCredits}) until ${new Date(sale.endsAt).toLocaleString()}.`);
}

main().catch((error) => { console.error('FLASH SALE FAILED:', error.message); process.exitCode = 1; });
