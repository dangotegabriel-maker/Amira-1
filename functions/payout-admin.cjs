'use strict';
// Admin tool for Host cash-outs. Runs against the LOCAL emulator by default.
//   node payout-admin.cjs list
//   node payout-admin.cjs paid <payoutId> <mobileMoneyReference>
//   node payout-admin.cjs reject <payoutId> "reason"
// Pay the Host by mobile money first, then mark the request paid.
const PROJECT = process.env.GCLOUD_PROJECT || 'amira-db680';
if (process.env.AMIRA_LIVE !== '1') process.env.FIRESTORE_EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
process.env.GCLOUD_PROJECT = PROJECT;

async function main() {
  const { initializeApp } = require('firebase-admin/app');
  const { getFirestore, FieldValue } = require('firebase-admin/firestore');
  const { HttpsError } = require('firebase-functions/v2/https');
  const { createHostPayouts } = require('./src/hostPayouts');
  initializeApp({ projectId: PROJECT });
  const db = getFirestore(), payouts = createHostPayouts({ db, FieldValue, HttpsError });
  const [command, id, extra] = process.argv.slice(2);
  if (command === 'list') {
    const page = await db.collection('hostPayouts').where('status', '==', 'requested').get();
    page.docs.forEach((doc) => { const d = doc.data(); console.log(`${doc.id}  ${d.credits} credits  GH₵${(d.amountMinor / 100).toFixed(2)}  ${d.method.network} ${d.method.number} (${d.method.accountName})`); });
    if (page.empty) console.log('No open cash-out requests.');
  } else if (command === 'paid' && id) console.log(await payouts.markPaid(id, extra || null));
  else if (command === 'reject' && id) console.log(await payouts.reject(id, extra));
  else console.log('Usage: list | paid <payoutId> <reference> | reject <payoutId> "reason"');
}
main().catch((error) => { console.error('FAILED:', error.message); process.exitCode = 1; });
