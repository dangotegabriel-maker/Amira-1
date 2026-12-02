# Buying Credits with Paystack

## How it works
1. The app asks the server for packages (`listCreditPackages`). Prices live on the server in `functions/src/creditPackages.js`, in pesewas.
2. The buyer taps a package. `initializeCreditRecharge` records a pending payment attempt and asks Paystack for a checkout link.
3. Paystack checkout opens in the in-app browser. Paystack shows the methods enabled on the account for the buyer's country, such as mobile money and cards.
4. When the browser closes, the app calls `verifyCreditRecharge`. The server checks the transaction with Paystack: it must have succeeded, with the same reference, amount and currency. Credits are then added exactly once.
5. Paystack also calls `paystackWebhook` after each successful charge. The server checks the signature, verifies again with Paystack, and adds the Credits if the app never confirmed. Credits can't be added twice.

The app never decides whether a payment succeeded. Only the server does, after asking Paystack.

## Setup (test mode)
1. Create a Paystack account and stay in **Test mode**. Copy the **test secret key** (`sk_test_...`).
2. For local emulators, add `PAYSTACK_SECRET_KEY=sk_test_...` to `functions/.secret.local`. Never commit this file.
3. For deployed functions: `firebase functions:secrets:set PAYSTACK_SECRET_KEY`.
4. In Paystack, go to Settings → API Keys & Webhooks. Set the webhook URL to
   `https://us-central1-<project-id>.cloudfunctions.net/paystackWebhook`.
5. Add `EXPO_PUBLIC_PAYSTACK_CHECKOUT=true` to `.env` and restart Expo with `--clear`.
6. Pay with Paystack's test cards or test mobile money numbers.

## Store rules
Google Play requires Google Play Billing for Credits bought inside an app installed from Play. Alternative billing is only open in some regions (UK, EEA, US, Australia and Japan as of late 2026), and Ghana is not one of them. Play Store builds should keep `EXPO_PUBLIC_PAYSTACK_CHECKOUT=false` and sell Credits through Google Play Billing. Paystack fits a website top-up page and Host payouts to mobile money.

## Prices
The packages in `creditPackages.js` are placeholders (GH₵10 for 100 Credits, up to GH₵200 for 2,300 Credits). Change them there, and redeploy functions.
