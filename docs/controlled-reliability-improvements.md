# Amira controlled reliability improvements

22 November 2026 UTC. This change preserves the existing application and uncommitted work. It corrects Quick Match role selection and the local incoming-call index manifest, and adds guarded Agora token renewal. Financial production code, commercial rates, rules, navigation and data records are unchanged. Nothing was deployed and no purchases or live calls were made.

## Corrected behavior

### Canonical Quick Match roles

`functions/src/quickMatchDomain.js` now uses the same `accountRole.js` helpers as the rest of the application. Approved status is determined by `hostStatus.isApproved`, never by legacy role/application strings. An approved Host with `role: consumer` can be a Host candidate and cannot start Consumer Quick Match. An unapproved account with an old Host role remains a Consumer; it does not gain Host privileges. Demo, availability and active-lock restrictions remain intact.

`functions/src/quickMatchService.js` no longer filters candidates by `role == host`, which previously excluded valid approved Hosts before the domain helper could see them. The existing candidate cap and reward reservation/accounting behavior are retained. No stored role fields are migrated.

Regression tests exercise both helper classification and the actual service candidate query/reservation path with in-memory Firestore doubles. They cover legacy/missing role values, approved/unapproved accounts, demos, missing profiles, busy/offline/locked Hosts, and rejection without reward mutation.

### Incoming-call indexes

The existing query in `src/services/callService.js` remains unchanged: participant array membership, receiver identity, ringing status, newest first, one result. Removing participant filtering would weaken the query's alignment with participant-only read rules.

`firestore.indexes.json` adds the full composite definition:

- `calls`: participantIds CONTAINS, receiverId ASC, status ASC, createdAt DESC.
- `users`: hostStatus.isApproved ASC, hostStatus.availability ASC, supporting the corrected Quick Match candidate query.

Existing indexes are retained. Tests derive the expected fields from the exercised queries and compare them to the manifest. This verifies the source contract; it does not create an index or prove cloud index readiness. A clean staging environment must build/validate these indexes before the corresponding functionality is considered deployed. Emulator tests alone cannot establish production index availability.

### Guarded Agora token renewal

The active VideoCall screen supplies a token-refresh callback for its specific call to `rtcService.joinSession`. It reuses `getVideoCallRtcCredentials`, whose existing server checks require an authenticated participant and connecting/connected/reconnecting call state. No new public token endpoint or client-supplied channel authority is introduced.

`src/services/rtcTokenRenewal.js` owns renewal for one join:

- Refreshes one minute before the credential expiry and also responds to the SDK expiry warning.
- Deduplicates simultaneous warning/timer requests.
- Validates the returned App ID, channel and RTC UID against the joined identity, and requires a valid token with an extended expiry and more than a minute remaining.
- Calls the installed Agora engine's `renewToken` without rejoining or resetting billing/free-time state.
- Times out a stalled refresh after at most 15 seconds or the remaining old-token lifetime, whichever is smaller.
- Stops on leave/destroy, account/call invalidation or replacement join. Late responses cannot renew the next call.
- On denied/malformed credentials, native renewal failure, timeout or an already-expired-token callback, emits a terminal RTC error. The existing screen teardown immediately removes RTC evidence/leaves media and requests authoritative call end. Existing server recovery remains responsible for final settlement if that request fails.

Already-expired tokens deliberately end the call rather than automatically rejoining into a potentially billable session. There is no retry loop extending uncertain media usage. A brief renewal-service outage can therefore end a call; this is the conservative reliability tradeoff for this increment.

The client does not log token values. Expiry scheduling uses the returned absolute timestamp and the device clock; correct device time is required. Native timing, background suspension and SDK behavior still need a physical-device test. The simulator is not evidence for these behaviors.

The installed `react-native-agora/src/IAgoraRtcEngine.ts` exposes `onTokenPrivilegeWillExpire`, `onRequestToken` and `renewToken`. The warning/renewal approach is also described in [Agora's token guidance](https://docs.agora.io/en/api-reference/faq/integration/token_related_issues) and the [React Native engine API](https://agoraio-extensions.github.io/react-native-agora/classes/IRtcEngine.html). This implementation conservatively terminates if expiry has already occurred.

## Recharge reversal review

**The financial reversal defect is documented and reproduced, not changed in production code by this increment.** The user requested review and a safe transactional correction, while preserving existing accounting unless a change is justified and tested. A generic refund policy for already-spent purchased value is not present.

Current evidence:

- `creditDomain.reversePurchased` moves purchased credits into legacy and leaves total balance unchanged.
- `creditService.reverse` writes the wallet, level/purchase provenance, reversal ledger (`affectsSpendable:false`) and payment-attempt status. It does not debit the compatibility balance in `users`.
- Existing domain tests explicitly encode this old behavior. New service characterization tests reproduce it through the actual reversal service, confirm retry behavior, and confirm unverified/partial requests do not write records in the test double. Passing these tests does **not** mean cash refunds are correct.
- The reversal service is not exported as a public callable/provider webhook, and checkout/provider verification remains unavailable. Do not enable it as a completed refund flow.

### Proposed safe transactional correction

Introduce a versioned reversal operation for future provider-verified full reversals, with explicit separation from historical provenance-only reversals. Start with the narrowly provable unspent case; require review for spent/ambiguous cases. This is a proposal, not an enabled operation.

1. A trusted provider adapter validates the actual refund/chargeback event, original payment, amount, currency and owner. A caller-supplied `verified: true` boolean is insufficient as an external trust boundary.
2. In one Firestore transaction, read the original payment attempt/provider reference, original recharge ledger, both wallet totals, qualifying purchase/level records, the proposed reversal ledger and globally unique provider-event binding. Perform all reads before writes.
3. Verify identity and amount on retries. A matching existing completed reversal is an idempotent return; the same event ID with another payment/owner/amount is a conflict. Do not merely treat any existing ledger document as success.
4. For the initial restricted path, require no ambiguous/spent-value exposure for the original grant. The aggregate wallet alone does not identify which purchase funded earlier consumption. Use original recharge provenance plus the complete intervening ledger, or add a reviewed per-grant allocation model. Reject/manual-review incomplete legacy history, prior provenance-only reversals, purchases with relevant spending, and insufficient available purchased value. A high total from bonus/legacy credits must not make a purchase reversible automatically.
5. For a proven unspent reversal of `R`, atomically reduce `purchasedCredits` and `totalBalance` by `R`; leave bonus, legacy and unallocated-spend counters unchanged. Update `users/{uid}.wallet.creditBalance` to the same new total in that transaction. Otherwise a later `readWallet` reconciliation can recreate the removed value as legacy credits.
6. In the same commit, write an immutable reversal debit (`bucket: purchased`, `affectsSpendable:true`, source and original-entry linkage, before/after accounting version), update qualifying purchase/level reversal records exactly once, and mark the payment attempt with the completed reversal and provider-event binding.
7. If concurrent spending changes read records, let Firestore retry and re-evaluate eligibility. Fail without partial writes if the invariant no longer holds. Never create negative spendable balances or silently take bonus/legacy value under an undefined policy.

Required acceptance tests before enabling that correction: purchased-only and mixed wallets; compatibility-total synchronization; invariant preservation; duplicate and conflicting events; concurrent reversal/spend; transaction failure/rollback; amount/currency/owner mismatch; prior reversals; stale/legacy wallet records; insufficient or previously spent purchased value; unchanged Host/platform totals for the strictly unspent case. Historical already-spent reversals require a separate explicit policy for debt/freeze, recoveries and Host/platform reward adjustments. Existing records must not be backfilled automatically.

## Files changed in this increment

Production source/configuration:

- `functions/src/quickMatchDomain.js`
- `functions/src/quickMatchService.js`
- `firestore.indexes.json`
- `src/services/rtcTokenRenewal.js` (new)
- `src/services/rtcService.js`
- `src/screens/main/VideoCallScreen.js` (renewal callback wiring only)

Tests:

- `functions/src/__tests__/quickMatchDomain.test.js`
- `functions/src/__tests__/quickMatchRoles.test.js` (new)
- `functions/src/__tests__/rechargeReversalReview.test.js` (new, characterization)
- `src/services/__tests__/incomingCallService.test.js`
- `src/services/__tests__/rtcService.test.js`
- `src/services/__tests__/rtcTokenRenewal.test.js` (new)
- `src/screens/main/__tests__/callPaymentUi.test.js`

Documentation: this file. Pre-existing changes in other files, including Firebase configuration, payment screens, navigation and SDK migration work, were preserved and are not attributed to this increment. Prior audit reports remain historical records.

## Verification

Final command: `node node_modules/jest/bin/jest.js --runInBand --watch=false` from the project root.

- **94 suites passed, 1,081 tests passed, zero failures** (53.422 seconds in the final warm run). This includes backend tests; do not add a separate backend count to this total.
- Compared with the audit baseline: three additional suites and 32 additional tests.
- Initial focused run: six suites / 87 tests passed. The first full run passed 94 suites / 1,080 tests; final review added the suspended-timer deadline regression and the complete final run above passed.
- Twelve changed/new JavaScript source/test files parsed successfully; the index manifest parsed successfully. Final renewal edits were parsed again. `git diff --check` found no whitespace errors in the modified tracked files (Git emitted existing LF/CRLF conversion warnings).
- Financial domain/services, call settlement, the backend token endpoint and billing service have no diff from HEAD. Their existing behavior remains unchanged.

Tests use fake clocks, mocked native SDKs and in-memory services; no emulator fixtures, production records or network purchases were touched. The suspended-runtime regression advances wall-clock time without firing timers and confirms that a late response cannot renew native media. No failed test runs occurred in this implementation task.

## Controlled two-device call test

Prerequisites requiring a separate controlled environment/setup task:

1. Use a disposable/staging Firebase environment with synthetic Consumer and approved-Host accounts, existing rules/functions and the reviewed index definitions. Validate actual index readiness. Do not reset or overwrite current emulator snapshots or production data.
2. Use a test Agora project with its App ID matching both native clients and the token service, and the server certificate configured securely. These credentials and deployment were not accessed or changed here. Firebase emulators do not simulate actual Agora media.
3. Install native Expo development builds with `react-native-agora` on two physical devices; Expo Go or the call simulator is insufficient. Disable the call simulator and use automatic device clocks. Ensure both clients explicitly target the same test backend and can reach it.
4. Prepare test entitlements/balances through a separately reviewed fixture process. Do not purchase real credits or alter live financial records. Keep existing rates/commissions unchanged.

Execution and evidence:

1. Sign in as Consumer on device A and approved Host on B. Repeat with a Host whose stored legacy role is Consumer; verify Host availability and Quick Match eligibility while Consumer-only start is rejected for that Host.
2. Start a direct video call. Confirm only B receives the ringing record, accept it, and verify real audio/video in both directions. Repeat decline/cancel/missed cases and verify locks/history.
3. Keep one call active for at least 32 minutes with sufficient synthetic credit/free time. This crosses two 15-minute token lifetimes. Observe renewal requests and continued media without a second join, renewed free preview or duplicate charge. Never record/log token payloads.
4. End a call while a renewal request is pending, then start another. Confirm the late response does not renew/rejoin the new channel. Repeat with logout/session replacement.
5. In the test environment only, simulate token endpoint denial, delayed response, invalid identity/token and native renewal failure. Confirm media leaves promptly, connected heartbeats stop, and the server ends/recovers the call with final history. Verify no continued billable connected evidence after teardown; inspect the existing lease/recovery interval rather than expecting an invented zero-delay settlement guarantee.
6. Repeat short network interruptions, background/foreground changes and permission denial under the application's existing behavior. Confirm any unsupported state fails visibly without duplicate settlement.
7. Reconcile Consumer wallet totals and ledger, call transaction/history records, pending Host earnings and platform totals. Compare renewal moments against the existing 10-second billing sequence: renewal itself must produce no debit, grant or accounting reset.

Record build versions, test environment identifiers (no secrets), device OS versions, sanitized call IDs, timing and ledger reconciliation results. Live RTC success, deployed index correctness, real Firestore contention and production signing remain unverified until these controlled gates pass. This change does not add background ringing, voice-only calling, payments, withdrawals or admin tools.
