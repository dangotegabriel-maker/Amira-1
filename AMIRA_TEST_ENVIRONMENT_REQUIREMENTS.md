# Amira isolated device-test environment requirements

Prepared 2026-11-22. This is a setup specification, not evidence that accounts have been created or a call has succeeded. Preserve the current working tree, including uncommitted reliability changes. No production deployment, purchase, account mutation or credit operation was performed for this preparation.

## Isolation decision: not ready yet

Use Firebase Emulator Suite with the explicit project ID `demo-amira-device-test` for the first physical-device run, and a separate Agora testing application. A Firebase demo project has no live resources. An emulator run does not validate deployed IAM or production indexes ([Firebase documentation](https://firebase.google.com/docs/emulator-suite/connect_firestore)).

The current configuration cannot be certified as production-isolated:

- `src/services/firebaseService.js` contains cloud Firebase fallback values. Emulator routing requires BOTH `__DEV__` and `EXPO_PUBLIC_USE_FIREBASE_EMULATORS=true`; a preview/release build is not a safe substitute.
- `.firebaserc`, local environment files and the existing local launcher use an existing project namespace. Their presence does not establish a separate test environment.
- `scripts/firebase-local.ps1` can import existing snapshots and update the local environment. Do not run it unchanged for this fresh synthetic test.
- `functions/grant-local-test-credits.cjs` is tied to an existing account and namespace. Do not execute it for this exercise.
- `functions/.env.local`, `functions/.secret.local` and `google-services.json` exist, but ownership, validity and test-only status of their configuration have not been externally verified. No secret values are included here.

## Prepare an isolated execution directory

Use a separate local copy of the CURRENT working files, not a clean checkout that omits uncommitted fixes. Exclude `.git`, all `.env*`, `.secret*`, Firebase exports/snapshots, logs, service-account files, `google-services.json`, build outputs and `node_modules`. Preserve source, lockfiles, rules, indexes and the current native project. Install locked dependencies there with `npm.cmd ci` at root and in `functions`; do not run migrations or deploy scripts. Keep the original Amira-1 directory untouched.

In that test copy only:

1. Use `.firebaserc` with default project `demo-amira-device-test`. Always also pass `--project demo-amira-device-test` to the emulator CLI.
2. Keep `firebase.json` rules/source paths and ports, but bind all emulators to `127.0.0.1` when using USB forwarding below. Ports: Auth 9099, Firestore 8080, Functions 5001, Storage 9199; UI 4001, hub 4400, logging 4500. Stop preparation if occupied by another session; do not terminate or reuse it blindly. Do not import any existing snapshot.
3. Supply non-production native Google-services configuration matching the application package, or prepare a reviewed test-only native variant that omits the Google-services plugin/file where unused. The existing Gradle plugin consumes native configuration separately from the JS Firebase SDK. Do not copy an unverified cloud file and claim complete isolation. This native configuration step remains outstanding.
4. Use Node 20 for the Functions process (local Node 20.20.2 is installed). Set `GCLOUD_PROJECT` and `GOOGLE_CLOUD_PROJECT` to the demo ID and `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099`, `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080`, `FIREBASE_STORAGE_EMULATOR_HOST=127.0.0.1:9199`. Remove inherited cloud credential paths and use an isolated CLI config directory with no production credentials.
5. Put a dedicated TEST Agora App ID in `functions/.env.local` as `AGORA_APP_ID`, and its matching certificate only in ignored `functions/.secret.local` as `AGORA_APP_CERTIFICATE`. Do not put the certificate in Expo public variables, logs or source control. Local secret overrides avoid relying on cloud Secret Manager ([Firebase configuration](https://firebase.google.com/docs/functions/config-env)). Ownership and validity must be confirmed by the project owner before use.
6. The existing `scripts/firebase-local-network.cjs` blocks non-loopback Node socket connections and may be loaded using `NODE_OPTIONS=--require=<absolute path>` for local Firebase tooling. Treat this as defense in depth, not an OS firewall or a guarantee covering Java, phones or every HTTP transport. Restrict backend egress at the OS/network layer for a strong isolation claim; the token library signs locally. Phones need internet for the dedicated Agora test project.
7. Start the local CLI from the test copy with `firebase.cmd emulators:start --project demo-amira-device-test --only auth,firestore,functions,storage --config firebase.json`. Do not use `deploy`, existing exports, or production credentials. Confirm logs identify the demo project, all four emulators and the intended rules. Scheduled maintenance needs separate emulator verification; do not assume cloud schedules run automatically.

For Metro, use a fresh PowerShell session with `EXPO_NO_DOTENV=1`, explicitly setting every public Firebase option below so no fallback is selected. Restart Metro with `--clear` after changes. These are synthetic example values, not credentials:

```powershell
$env:EXPO_NO_DOTENV='1'
$env:EXPO_PUBLIC_USE_FIREBASE_EMULATORS='true'
$env:EXPO_PUBLIC_FIREBASE_EMULATOR_HOST='127.0.0.1'
$env:EXPO_PUBLIC_FIREBASE_PROJECT_ID='demo-amira-device-test'
$env:EXPO_PUBLIC_FIREBASE_API_KEY='demo-amira-device-test-key'
$env:EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN='demo-amira-device-test.firebaseapp.com'
$env:EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET='demo-amira-device-test.appspot.com'
$env:EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID='123456789012'
$env:EXPO_PUBLIC_FIREBASE_APP_ID='1:123456789012:android:0000000000000000000000'
```

Set `EXPO_PUBLIC_AGORA_APP_ID` to the dedicated test application's ID privately if needed by the client. Clear inherited payment/Google OAuth configuration and any RTC simulator flags. Do not configure purchase providers. Use password authentication in Auth Emulator. USB reverse allows loopback URLs on each phone to reach this computer; see the device plan. LAN is an alternative only with explicit private-network firewall rules and the correct host address for every emulator; Metro tunneling alone does not tunnel Firebase.

## Synthetic account fixture specification

Create fixtures ONLY after the isolation checks pass. These accounts have not been seeded. Use Auth Emulator's local UI or a reviewed local Admin script, never production Firebase Console. Use three synthetic Auth UIDs and fresh random passwords kept privately. No admin claims.

| Device/use | Synthetic UID | Numeric login/accountId | Stored role | Approval |
|---|---|---|---|---|
| A, Consumer | device-test-consumer | 910000001 | consumer | false |
| B, ordinary Host | device-test-host | 910000002 | host | true |
| B, legacy Host, separate run | device-test-legacy-host | 910000003 | consumer | true |

The Auth email must be `<accountId>@accounts.amira.app`, and `users/{uid}.accountId` must match; this is the application's numeric login convention (`src/services/firebaseService.js`). Use the emulator only: these synthetic aliases are not email delivery destinations.

Construct profiles from `DEFAULT_USER_PROFILE` in `src/services/firebaseService.js` and defaults in `src/models/userModel.js`: matching `uid`, synthetic username/email, adult DOB (e.g. 1990-01-01), age, country, completed profile, `wallet.creditBalance:0`, and empty/default earnings. Use synthetic metadata `testFixture:'device-test-v1'`. Set `isDemo:false`: Amira's demo flag intentionally excludes accounts from real call flows; a Firebase demo project and Amira's `isDemo` field mean different things.

For both Hosts set `hostStatus.hasApplied:true`, `isApproved:true`, `availability:'offline'` initially, and retain the existing ENTRY rate/profile defaults. Do not invent approval-state enums or new rates. Use the app to go online. The legacy fixture must retain stored `role:'consumer'` throughout the regression. Do not assign VIP membership, paid purchases, withdrawal destinations or admin claims. Keep block lists and call locks initially absent. Set Consumer `consumerRewards/{uid}` to `quickMatchCount:4`, `quickMatchReserved:0`, `freeVideoSeconds:0` in this isolated fixture only. Record the daily-preview entitlement and policy actually applied; do not modify business policy to simplify expected numbers.

## Synthetic credits: safe method, not an endpoint

Use the existing trusted module `createCreditService(...).grantBonus(uid,{eventId:'device-test-v1-initial',credits:5000,source:'isolated-device-test'})` from `functions/src/creditService.js`, invoked by a one-off local Admin process. This is a test balance, not a price or commercial rate. It updates the wallet, compatibility balance and idempotent bonus ledger transactionally. Verify repeat invocation does not add another grant. Do not directly increment just `users.wallet.creditBalance`, fake a payment webhook or add an HTTP/callable grant function.

A local invocation is permitted only after a reviewed wrapper has all these guards: exact demo project allowlist; exact loopback emulator endpoints set BEFORE loading Admin SDK; no cloud credential path; confirmation of the local emulator hub/project; exact synthetic UID allowlist; matching `testFixture` marker; fail if an existing account has conflicting identity/role; fixed event ID; and a before/after ledger assertion. Do not accept arbitrary project/host/UID command-line overrides. No wrapper was added or executed in this task because the isolated runtime/native configuration has not yet been established. The existing account-bound grant script is not this wrapper.

Bonus credits suffice for call tests. They do not establish purchased-credit gift eligibility or payment/refund correctness. Do not grant purchased credits, exercise recharge reversal, withdraw, or call payment providers for this test. The known recharge-reversal issue remains outside this device exercise.

## Security verification before giving a GO

In the isolated emulator, use authenticated CLIENT requests (Admin bypasses rules) to confirm: signed-out reads denied; another user's private data denied; Consumer cannot approve itself, change wallet/rates/earnings, write calls or settlement records; nonparticipant cannot read call/obtain token; participant gets only authorized call access. Review `firestore.rules`, `storage.rules`, callable authorization in `functions/src/index.js` and role helpers. Run existing emulator security tests only after checking each script's host/project overrides; do not execute them blindly against a default project. Emulator success is not evidence of deployed rules/IAM/App Check enforcement.

Before fixtures and again before each call, verify resolved JS project equals the demo ID, build is debug, four emulator connections succeed, Auth UID is on the fixture allowlist, backend runtime project matches, and native configuration has no production association. A deliberately unavailable emulator must cause failure, not cloud success. Capture sanitized evidence, never tokens or passwords. Until these checks are observed, production isolation is a REQUIREMENT, not a verified property.

For cloud index validation later, use a separately provisioned staging Firebase project with no production accounts, no production credentials and no production payment integrations. Review and apply rules/functions/indexes only there, explicitly targeting that project. This task did not provision or deploy such a project.
