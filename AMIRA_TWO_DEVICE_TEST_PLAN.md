# Amira controlled two-device video-call plan

Prepared 2026-11-22. Execution status: NOT RUN on physical devices. Follow `AMIRA_TEST_ENVIRONMENT_REQUIREMENTS.md` first. Do not proceed while isolation, test Agora credentials or native configuration remains unverified.

## Build and install on two Android phones

The app requires its own native development build: Expo Go cannot supply the installed `react-native-agora` module. Existing `eas.json` development profile produces an internal development APK, but contains no environment separation. Prefer local compilation from the isolated copy; do not use preview/production profiles for the emulator test. [Expo local build instructions](https://docs.expo.dev/guides/local-app-development/) and [APK installation instructions](https://docs.expo.dev/build-reference/apk/) describe these supported workflows.

1. Prepare the isolated copy/configuration and both phones with no real Amira account/app data. Android minimum in installed RN defaults is API 24; verify final merged manifest. Enable Developer options and USB debugging, connect both phones, and accept their USB trust prompts. Keep identifiers private. Run `adb devices`: both must show `device`, not `unauthorized` or `offline`.
2. Verify the local JDK, SDK, NDK and Gradle dependencies listed in readiness. Ensure `JAVA_HOME` selects a compatible JDK consistently; the current `java` on PATH and Gradle launcher use different JDKs. Resolve native dependency/build errors before installation. Do not run `expo prebuild --clean` over the preserved project.
3. With the test configuration in place, from the isolated copy's `android` directory run `./gradlew.bat :app:assembleDebug --console=plain`. Initial dependency downloads may be needed; this is local compilation, not Firebase deployment. Alternatively use `npx expo run:android --device` from that copy after verifying its environment; it builds, installs and starts Metro. The explicit Gradle route gives better control with two phones.
4. Verify a newly built `android/app/build/outputs/apk/debug/app-debug.apk` exists, its timestamp/hash corresponds to this source/configuration, and Agora is linked. Do not substitute an old APK from backups. From the copy root:

```powershell
# Replace placeholders privately with the two adb serials.
$deviceA='<consumer-device-serial>'
$deviceB='<host-device-serial>'
$testApk=(Resolve-Path 'android/app/build/outputs/apk/debug/app-debug.apk').Path
adb -s $deviceA install -r $testApk
adb -s $deviceB install -r $testApk
foreach($device in @($deviceA,$deviceB)) {
  foreach($port in @(8081,9099,8080,5001,9199)) {
    adb -s $device reverse "tcp:$port" "tcp:$port"
  }
}
# In the Metro shell, with all isolated environment variables already set:
npx expo start --dev-client --localhost --clear
```

5. Open the installed Amira development client on each phone and select/enter the local Metro development server (`http://127.0.0.1:8081` through USB forwarding). Use the development-client link printed by Expo if needed. Grant microphone/camera permissions. USB forwarding keeps Firebase local while phones retain Wi-Fi/mobile internet for Agora. A tunnel for Metro alone is insufficient.
6. Existing package is `com.gabsads.amira`. `install -r` preserves app data and can collide with an existing install/signature. Use dedicated devices or a separate Android user with no production session; do not uninstall or clear anyone's real app data. A package-suffixed test variant would require a reviewed native/config change and is not implemented here.
7. Verify each phone's resolved project is the demo project, login routes to Auth Emulator and all calls use local Functions. Verify emulator failure causes an error, not cloud fallback. Do not rely only on a console message saying Firestore connected. Restart Metro after env changes. Keep phones foreground, awake, powered and connected; backgrounding is deliberately handled as call termination by `VideoCallScreen.js`.

## Fixture and evidence preflight

Seed only the three synthetic accounts specified in requirements after isolation passes. Device A uses Consumer; device B first uses normal Host, then signs out and uses the legacy-role Host. Keep only the target Host online so Quick Match selection is deterministic. Seed bonus credits through the guarded local method, not a purchase. Record baseline wallet buckets, compatibility balance, Host earnings, platform total and reward/preview entitlement state before EACH scenario. Do not reuse a prior fixture's results as a baseline.

Record date/time UTC, source revision plus dirty-file fingerprint, APK SHA256, OS/API versions (no device serials), network type, test project label, call IDs, accounting version and policy/rate snapshot. Keep only synthetic IDs in test evidence. Never record tokens, certificates, passwords or unredacted SDK/network payloads. For renewal, capture only request times, expiry timestamps, matching channel/UID identity checks and native renewal result codes using a debugger or sanitized temporary test instrumentation. Do not infer native renewal from a Jest pass.

## Scenarios and pass criteria

| ID | Actions | Required observations |
|---|---|---|
| T01 | Sign in Consumer on A using numeric synthetic account ID; sign out/in once. | Correct Consumer profile, no Host tools, wallet agrees with fixture, session persists only in test environment. Incorrect password rejected. |
| T02 | Sign in approved Host on B; toggle offline/online in app. | Approval recognized; availability persists through authorized backend flow; offline Host not offered as callable; online Host can receive. |
| T03 | Discover/open Host from Consumer. | Correct synthetic identity and current existing rate; no unrelated users; direct-call route targets correct Host. Repeat after availability change. |
| T04 | Start direct call, reject on B. Repeat and allow ring timeout; separately cancel from A before acceptance. | Incoming prompt appears only on B; correct terminal state; no paid increments, wallet debit or Host/platform earnings; locks clear and subsequent call succeeds. |
| T05 | Start direct call, accept on B. | Two-way live audio/video, correct participants; connecting then connected only with RTC evidence; appropriate preview/paid transition and existing disclosure; neither party billed merely for ringing. |
| T06 | Mute/unmute microphone on each phone; switch front/rear camera. | Remote party confirms silence/resumed audio and correct camera image without leaving channel; no duplicate charge or new call. Existing UI offers camera switching, not a user camera-off button. Mark camera-off UI test not applicable; separately check automatic media pause on payment/reconnection. |
| T07 | Quick Match with only normal Host online; accept an offer, then repeat reject/timeout/cancel scenarios. | Offer reaches Host, connected call uses expected intro; one entitlement reservation/consumption per completed match; rejected/unconnected flow does not consume paid call increments or leave stuck reservations. |
| T08 | On B sign out, log into legacy-role approved Host; keep normal Host offline. Repeat discovery, direct acceptance/rejection and Quick Match. | `hostStatus.isApproved:true` makes this account a Host despite raw `role:'consumer'`; it is eligible for selection and receives earnings, cannot act as a Consumer for paid initiation/rewards. Confirm raw role wasn't silently changed by fixture preparation. |
| T09 | During a separate short connected call interrupt Agora internet on one phone briefly while keeping app foreground; restore within configured grace. | Reconnecting indication, evidence-based billing pause, recovery in same call/channel with no duplicated settlement. Read grace from `shared/callRecoveryConfig.js`; compare timing to that value, not a guessed timeout. |
| T10 | Repeat with outage beyond grace; test backend connectivity loss separately (USB forwarding interruption), then restore. | Terminal failure/recovery, released locks, no continued billing after lease/deadline, no stale call resurrected. End/reconciliation becomes observable when backend returns. Outage of backend is distinct from loss of Agora media. |
| T11 | Dedicated uninterrupted direct call for at least 32 minutes of connected media. | Continuous real media through original 15-minute expiry and the next renewal boundary; two successful renewals on EACH device, roughly 14 and 28 minutes after initial credentials. Record exact expiry/request times; no token data. Same channel and per-user RTC UID; `renewToken` returns success; no forced rejoin, extra call or duplicated billing. |
| T12 | Separate call: make token refresh unavailable near renewal while keeping other conditions observable, then restore. | Bounded renewal failure ends/tears down the call; media evidence stops; no stale response applied after hang-up. Do not weaken authentication or extend token TTL to obtain a pass. Existing unit tests cover races; this scenario proves native integration behavior. |
| T13 | End from A; new call, end from B; separately background/lock one phone. | Remote teardown, terminal backend state/history, stopped camera/mic/timers, locks released; repeated end/reconcile is idempotent. Background termination is current behavior, not a background-call support claim. |
| T14 | Reconcile every completed scenario using procedure below. | Wallet, Host, platform and ledger totals agree; no duplicate settlement or unexplained differences. |

For outages, use a controlled router/network method where possible: opening Android settings or locking the screen may background the app and trigger a different termination path. Current `functions/src/callRecoveryConfig.js` defines a 10-second reconnect grace, 3-second heartbeat interval and 12-second connection lease; `shared/callRecoveryConfig.js` exposes the same values to the client. Restore a short interruption well inside grace, and exceed grace for the terminal case. Record which connection actually failed. Do not combine the 32-minute renewal proof with intentional outages; run those separately.

## Financial reconciliation (existing behavior only)

Sources: `functions/src/callRecovery.js`, `callDomain.js`, `connectionAccounting.js`, `creditDomain.js`, `economyDomain.js`; actual call `economicsSnapshot` and current policy. No new prices or commission percentages are specified here. Use only a no-VIP, no-other-activity fixture for the simplest comparison; note that commission policy is read during settlement, so keep isolated policy unchanged during the run.

1. Snapshot `users/{consumer}.wallet.creditBalance`, `creditWallets/{consumer}` buckets and total, `hostEarnings/{host}.pendingCreditsEquivalent`, `platformRevenue/creditsEquivalent.accruedCreditsEquivalent`, rewards, and any prior ledger IDs. Preserve before/after values locally with synthetic identifiers only.
2. On completion, inspect `calls/{callId}`, `callHistory/{callId}`, `creditTransactions` filtered by call ID, and `creditWallets/{consumer}/ledger` call entries. Wait for terminal reconciliation, not only the screen closing. No manual edits to make totals match.
3. Let D be sum of that call's ledger `credits`, H sum of `hostShareCreditsEquivalent`, P sum of `platformFeeCredits`. Require D = H + P; Consumer total decrease = D; compatibility balance equals wallet total; Host pending increase = H; platform accrued increase = P; `call.billedCredits = D`. Separate any documented non-call transactions rather than treating them as call earnings.
4. Check exactly one settlement per `billingIncrement`, sequential increments up to `settledIncrements`, and a corresponding wallet ledger entry for each. For v3 the debit increment is the difference between successive cumulative floor(rate * n / 6) values. Compare rounding to existing implementation, not rounded wall-clock minutes. Free preview/Quick Match intro, connected-time accounting, interruption leases and final partial intervals affect the count.
5. Verify bonus/purchased/legacy/unallocated-spend bucket semantics using the actual wallet ledger; do not expect every debit to immediately decrease a named purchased bucket. Reject/cancel/never-connected cases must have D=H=P=0. Retrying end/reconcile must leave totals unchanged.
6. Capture evidence after 32-minute completion and a follow-up short call proving locks were released. Host pending rewards are not proof of withdrawable cash, approved payout or successful payment processing.

## Exit criteria

All applicable scenarios must have observed evidence, plus explicit staging index/rules verification before any cloud rollout. A unit-test pass, successful APK build or emulator-only call is not a two-physical-device pass. Any missing renewal evidence, unexplained financial delta, missing index, security-rule bypass or unclear project routing is a stop condition. Preserve failures and logs; do not patch balances or change business policy. Leave purchases, recharge reversals and withdrawals out of this run.
