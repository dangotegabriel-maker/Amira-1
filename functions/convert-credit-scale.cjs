'use strict';
// One-time conversion of saved data to the 100x Credit scale (PR 66).
// Multiplies every saved Credit amount by 100 so balances, Levels, bonds,
// host earnings and host call rates match the new prices. Ledger and gift
// history are records of the past and are left as they were.
//
// Run from the functions folder. It only reports unless you add --apply:
//   node convert-credit-scale.cjs --emulator           # local emulator, report
//   node convert-credit-scale.cjs --emulator --apply   # local emulator, convert
//   node convert-credit-scale.cjs --live               # amira-db680, report
//   node convert-credit-scale.cjs --live --apply       # amira-db680, convert
// --live uses Google Application Default Credentials
// (gcloud auth application-default login).
// It runs once per database: a marker document stops a second run.
const admin = require('firebase-admin');
const { starterGiftConfig } = require('./src/giftCatalog');

const FACTOR = 100;
const PROJECT = 'amira-db680';
const MARKER = 'adminMigrations/credit-scale-100';
const args = new Set(process.argv.slice(2));
const apply = args.has('--apply');
if (args.has('--emulator') === args.has('--live')) { console.error('Pass exactly one of --emulator or --live.'); process.exit(2); }
if (args.has('--emulator')) process.env.FIRESTORE_EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
process.env.GCLOUD_PROJECT = PROJECT;
admin.initializeApp({ projectId: PROJECT });
const db = admin.firestore();

const scale = (value) => (Number.isSafeInteger(value) && value > 0 ? value * FACTOR : value);
const scaleFields = (data, test) => {
  const out = {};
  for (const [key, value] of Object.entries(data || {})) if (test(key) && Number.isSafeInteger(value) && value > 0) out[key] = scale(value);
  return out;
};
const BOND_MINS = [0, 1, 30000, 100000, 300000, 800000];
const bondLevel = (points) => BOND_MINS.reduce((level, min, index) => (points >= min ? index : level), 0);

async function main() {
  const marker = await db.doc(MARKER).get();
  if (marker.exists) { console.log(`Already converted on ${marker.data().convertedAt?.toDate?.() || 'an earlier run'}. Nothing to do.`); return; }
  const plan = [];
  const add = (ref, update, note) => { if (Object.keys(update).length) plan.push({ ref, update, note }); };

  for (const doc of (await db.collection('users').get()).docs) {
    const data = doc.data(), update = {};
    if (Number.isSafeInteger(data.wallet?.creditBalance) && data.wallet.creditBalance > 0) update['wallet.creditBalance'] = scale(data.wallet.creditBalance);
    const rate = data.hostProfile?.videoRateCredits;
    if (Number.isSafeInteger(rate) && rate > 0 && rate < 1000) update['hostProfile.videoRateCredits'] = scale(rate);
    add(doc.ref, update, `user ${doc.id}`);
  }
  for (const doc of (await db.collection('creditWallets').get()).docs)
    add(doc.ref, scaleFields(doc.data(), (k) => ['purchasedCredits', 'bonusCredits', 'legacyCredits', 'unallocatedSpentCredits', 'totalBalance'].includes(k)), `wallet ${doc.id}`);
  for (const doc of (await db.collection('consumerLevels').get()).docs)
    add(doc.ref, scaleFields(doc.data(), (k) => ['lifetimeQualifyingPurchasedCredits', 'reversedQualifyingCredits'].includes(k)), `level ${doc.id}`);
  for (const doc of (await db.collection('hostBonds').get()).docs) {
    const update = scaleFields(doc.data(), (k) => ['points', 'chatPointsToday'].includes(k));
    if (update.points) update.level = bondLevel(update.points);
    add(doc.ref, update, `bond ${doc.id}`);
  }
  for (const doc of (await db.collection('hostEarnings').get()).docs)
    add(doc.ref, scaleFields(doc.data(), (k) => k.endsWith('CreditsEquivalent')), `host earnings ${doc.id}`);
  const platform = await db.doc('platformRevenue/creditsEquivalent').get();
  if (platform.exists) add(platform.ref, scaleFields(platform.data(), (k) => k.endsWith('CreditsEquivalent')), 'platform revenue');

  const gifts = await db.doc('giftConfig/current').get();
  if (gifts.exists) plan.push({ ref: gifts.ref, set: starterGiftConfig(), note: 'saved gift catalogue -> new starter catalogue' });
  const levels = await db.doc('levelConfig/current').get();
  if (Array.isArray(levels.data()?.thresholds)) add(levels.ref, { thresholds: levels.data().thresholds.map(scale) }, 'saved Level thresholds');
  for (const name of ['economyConfig/current', 'messagingConfig/current', 'vipConfig/current'])
    if ((await db.doc(name).get()).exists) console.log(`Note: ${name} is saved. Check any Credit amounts in it by hand.`);

  for (const item of plan) console.log(`${item.note}: ${JSON.stringify(item.set ? '(replaced)' : item.update)}`);
  console.log(`${plan.length} documents to change.`);
  if (!apply) { console.log('Report only. Add --apply to convert.'); return; }
  for (let i = 0; i < plan.length; i += 400) {
    const batch = db.batch();
    for (const item of plan.slice(i, i + 400)) item.set ? batch.set(item.ref, item.set) : batch.update(item.ref, item.update);
    await batch.commit();
  }
  await db.doc(MARKER).set({ factor: FACTOR, documents: plan.length, convertedAt: admin.firestore.FieldValue.serverTimestamp() });
  console.log('Converted.');
}
main().catch((error) => { console.error(error.message); process.exit(1); });
