# Amira recommended next steps

Date: 21 November 2026 (UTC). This is a proposed sequence, not implementation authorization or a record of changes. Existing work should be preserved. See [audit](AMIRA_PROJECT_AUDIT.md), [inventory](AMIRA_FEATURE_INVENTORY.md), and [issues](AMIRA_TECHNICAL_ISSUES.md).

## 1. Preserve a reproducible baseline

Record the current uncommitted changes with their owner before integrating further research or implementation. Keep the Android migration backup and existing reports. Establish the current source/lockfile/native configuration as a reviewable baseline rather than replacing the project.

Evidence: current Git status, `package.json`, lockfiles, ignored `android/`, untracked `android-before-sdk58-rebuild/`, `metro.config.js` and migration documentation under `docs/`.

Acceptance: the current 91-suite serial run is reproducible, direct dependencies are documented, and a clean test environment is distinct from existing emulator data/cloud projects. Backend checks should also run under the deployment runtime chosen for the project. Keep this audit's no-live-service boundary until an integration task explicitly scopes otherwise.

## 2. Reconcile the confirmed business model with existing accounting

Write one agreed product/economy specification before renaming or adding balances:

- Diamonds: whether this is the customer name for existing Credits, package prices/currencies, bonus treatment and ownership of balances.
- Calls: displayed/accepted rates, free previews, automatic continuation, billing rounding, insufficient balance, reconnect/disconnect charging and refunds.
- Gifts: eligible purchased value, gift prices, Host/platform shares and promotional restrictions.
- Earnings: which call/gift events become eligible rewards, pending/approved/available states, cash conversion and settlement timing.
- Withdrawals: payout methods, minimums/fees, review, reservations, failed transfers, reversals and reconciliation.
- Administrative authority: who can approve Hosts, change rates/commissions, moderate accounts, approve earnings and payouts, and inspect financial records.

Evidence: T01–T03, T07, T09, T11; `creditDomain.js`, `economyDomain.js`, `giftDomain.js`, `callRecovery.js`, `pricing.js`, `HostEarningsScreen.js`.

Acceptance: every displayed amount and ledger unit has a defined meaning; existing balances have an explicit migration policy if one is needed. Development defaults are not silently treated as approved business decisions.

## 3. Fix narrowly proven correctness gaps first

Prioritize Quick Match's conflicting role helpers/query (T06), the incoming-call index manifest mismatch (T08), RTC token renewal (T05), and presence refresh semantics (T13). Review pricing disclosure versus server-selected rate, wallet transaction labels/non-spendable reversals, and inactive-user refund timing (T09, T16, T23).

Evidence: `accountRole.js` versus `quickMatchDomain.js`/`quickMatchService.js`; `callService.subscribeIncoming` versus `firestore.indexes.json`; `rtcService.js`; `presenceService.js`; `WalletScreen.js`; `socialMessaging.js`.

Acceptance: focused regressions reproduce the previous defect and pass after its fix. Specifically test approved Hosts retaining legacy Consumer roles, genuine Consumers, unapproved legacy Host roles, calls exceeding token lifetime, and foreground sessions exceeding the freshness window. Do not broaden this into a visual rewrite.

## 4. Establish one complete onboarding and Host review path

Validate a supported Consumer authentication method in an isolated environment. Complete OAuth configuration or deliberately scope another supported method; keep unavailable phone sign-in truthful. Test profile bootstrap, persistence, logout, retry, account switching and account recovery.

Enable/test media only in the isolated environment, verify upload/storage rules and failed-upload cleanup, and complete trusted Host submission/review. Approvals must remain server/admin controlled. Camera captures are not sufficient evidence of identity/age without the agreed review checks.

Evidence: T04, T10, T18, T21; `LoginScreen.js`, `firebaseService.js`, `mediaService.js`, `hostApplicationService.js`, `HostApplicationScreen.js`, security rules.

Acceptance: a new Consumer can register, finish a profile, submit all Host requirements, remain unapproved while pending, and become a Host only through an authorized, auditable operation. Invalid/incomplete submissions and self-approval attempts are rejected at trusted boundaries.

## 5. Prove foreground two-device calling before adding more call products

Use two native development clients and synthetic Consumer/approved-Host accounts against explicitly scoped test services. Test accept, decline, cancel, missed/expired calls, simultaneous callers, token mismatch, permission denial, background/resume, network loss/reconnection, process death, insufficient funds, free-to-paid transition and long sessions. Compare visible duration/charges to server records after every scenario.

Evidence: `VideoCallScreen.js`, `rtcService.js`, `IncomingCallListener.js`, backend `index.js`, `callRecovery.js`, `connectionAccounting.js`, and existing call tests.

Acceptance: both parties receive real audio/video; tokens renew safely; stale locks clear; no duplicated charges; disconnected time follows policy; history, wallet, Host and platform totals reconcile. Clearly label foreground-only support until push/native incoming-call behavior is implemented. Treat voice-only calls as a separate missing feature, not a small UI label change.

## 6. Complete sandbox purchases and financial reconciliation

Build on the existing wallet/provenance/idempotency foundation. Implement a trusted package catalog, payment initialization, provider verification/webhook handling, fulfillment recovery and operational reconciliation. Complete refund/chargeback behavior before real collection; do not expose the current provenance-only reversal as a completed refund solution.

Validate gifts and paid calls using fulfilled synthetic/test purchases. Cover duplicate requests, duplicate provider events, wrong owner/reference/currency/amount, interrupted fulfillment, simultaneous spends, catalog changes and already-spent reversals. Keep consumer rewards separate from purchased value and approved Host earnings.

Evidence: T01, T07, T11, T16; `creditService.js`, `creditDomain.js`, `giftService.js`, `callRecovery.js`, backend exports and unavailable payment screens.

Acceptance: one test payment produces exactly one ledger credit; every supported debit/refund is understandable in history; provider totals, wallet movements, Host rewards and platform revenue reconcile. Real purchase/deployment activity remains a separate explicitly scoped task.

## 7. Implement minimum administrative and payout operations

Start with the operational requirements of the confirmed model: user/Host review, controlled rates/commissions, report review and sanctions, payment reconciliation, reward approval and withdrawals. Use narrow permissions, reviewable state transitions and immutable audit evidence rather than broad direct document editing.

Implement pending → eligible/approved → available → reserved → paid/failed/released balances according to the agreed policy, with idempotency and accounting invariants. A payout API response alone should not mark funds permanently paid without the provider's agreed confirmation semantics.

Evidence: T02, T03, T18, T21; admin claims in `firestore.rules`, pending-only `hostEarningsService.js`, `HostEarningsScreen.js` and accounting records.

Acceptance: operators can perform each authorized action with attribution; withdrawals cannot exceed available earnings; concurrent/duplicate requests cannot pay twice; failures and reversals reconcile. No test should require real user funds.

## 8. Run isolated integration/security/build gates

Run the existing 21 emulator scripts against a disposable fixture namespace/services, after reviewing their configured ports and mutation behavior. Add only missing regression tests justified by findings. Verify rule-denied mutations, public/private identity separation, capture locking, report payloads and moderation enforcement. Validate all compound queries against production-compatible index definitions.

Establish server-side payload/rate safeguards and appropriate app attestation; verify local configuration cannot silently redirect test work into the live project. Confirm release signing, native module linkage and supported iOS/Android behavior through reproducible builds. Add meaningful CI/lint/schema checks incrementally; a TypeScript migration is not a prerequisite for fixing these issues.

Evidence: T08, T10, T12, T14, T15, T21, T22; `firebase.json`, rules/indexes, `.npmrc`, manifests, native build configuration and test suites.

Acceptance: local test results, emulator integration results, device evidence and deployment verification are separate recorded gates. No “production ready” claim rests only on mocked Jest tests or an existing `dist/` folder.

## 9. Incorporate Cherry research as a comparison against this baseline

No Cherry research was supplied or evaluated in this audit. When it is provided, map each proposed idea to the inventory: preserve an existing implementation, improve a partial feature, replace a dormant placeholder deliberately, or add a genuinely missing feature. Maintain Amira's original identity and confirmed paid Consumer/Host model.

Defer referral rewards, Moments publishing, rankings, translation, extra VIP content surfaces, nudges and broad visual changes until the essential onboarding → calling/gifting → payment → eligible earnings → withdrawal/admin chain is reliable. Existing truthful unavailable states should remain truthful until their backend workflows are complete.

Acceptance: the next development scope cites the relevant inventory entries and issues, identifies what is preserved, and has observable completion criteria. Do not restart or replace Amira based on the outdated README.

## Suggested first implementation milestone

After this audit is reviewed, a bounded first milestone is **a verified Consumer-to-approved-Host foreground video call in an isolated test environment**, with canonical role checks, required indexes, renewal/recovery and reconciled synthetic credit accounting. Pair that with the product/economy specification so later payment/admin work does not encode unapproved assumptions.

This milestone deliberately stops short of claiming real purchases, approved cash earnings or withdrawals work. Those are separate major deliverables with explicit gates above.
