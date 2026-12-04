# Amira device-test readiness

Assessment date: 2026-11-22. Scope: preserved working tree in `C:/Users/NiBS-GA/Amira-1`, including the prior reliability improvements. No application source, financial behavior, rules or deployed services were changed by this preparation.

**Decision: NO GO for an end-to-end device test yet.** The test procedure and synthetic fixtures are specified, but two physical devices, a verified isolated runtime/native configuration, dedicated Agora credentials and executed security checks are still required. No real-device video call, purchase, account creation or test-credit grant was performed.

## Native build inspection

| Item | Observed configuration / implication |
|---|---|
| JS/native stack | `package.json`: Expo ~58.0.23, React Native 0.88.1, React 19.3.0, `expo-dev-client` ~58.0.18, `react-native-agora` 4.6.4. Native development build required. |
| Android identity | `app.json` and `android/app/build.gradle`: `com.gabsads.amira`, version 1.0.0, versionCode 1. Same package can collide with existing installations. |
| Gradle | Wrapper 9.4.1; installed RN version catalog declares AGP 9.2.1. Actual Gradle configuration output confirms compile SDK 37, target 36, minimum 24, build tools 37.0.0, NDK 27.1.12297006 and Kotlin 2.2.10. Final APK/manifest validation remains outstanding. |
| Local SDK inventory | Android platforms 33, 36, 37.0; build tools include 37.0.0; required NDK directory present. Presence alone is not proof of successful compilation. |
| Java | PATH `java -version`: Temurin 21.0.12.1. Gradle `--offline --version`: launcher/daemon JDK 17.0.16 via JAVA_HOME. Align intentionally before troubleshooting; do not silently change machine-wide Java. |
| Native settings | `android/gradle.properties`: new architecture and Hermes enabled, four ABIs. Debug manifest permits cleartext emulator HTTP. Native camera/audio permissions are configured. Agora native compatibility still requires a successful build and physical execution. |
| Signing | Debug signing configured; release also references debug signing. This is not production-signing readiness. |
| EAS | `eas.json` development = developmentClient + internal APK. No dedicated isolated test environment/profile. Preview/production must not be substituted for the emulator debug build. |
| Local devices/artifact | `adb devices` returned zero connected devices. Expected debug APK did not exist at initial inspection. Nothing was installed on any phone. |

Exact build, USB forwarding and installation instructions are in `AMIRA_TWO_DEVICE_TEST_PLAN.md`. Local native compilation can validate integration without deploying Firebase. Any artifact built with the existing configuration must not be treated as the isolated test artifact: build again from the isolated configuration first.

## Firebase and Agora findings

| Area | Status | Evidence and remaining action |
|---|---|---|
| Authentication | Implemented; isolated device behavior unverified | `src/services/firebaseService.js` supports persisted native Auth and numeric account login via synthetic email alias. Emulator routing is DEV-only. Use Auth Emulator and new synthetic profiles, not real accounts. |
| Environment separation | Not verified; blocker | Cloud fallback in `firebaseService.js`; existing namespace in local tooling; native Google-services config separate from JS config. No hard universal fail-closed test build. Follow requirements, verify resolved project and failure behavior before writing fixtures. |
| Firestore rules | Source present; new isolated run not verified | `firestore.rules` protects balances/approval and participant access. Admin fixtures bypass rules, so client denial tests are mandatory. No deployed rules were inspected or changed. |
| Functions | Source and automated coverage present; isolated runtime not verified | `functions/src/index.js`, `firebase.json`, Node 20 runtime, region us-central1 client use. Test local callable routing/authorization and cold starts with isolated secrets. No deployed function was invoked. |
| Agora credentials | Configuration mechanism present; validity/test ownership unverified | `functions/src/index.js`: App ID parameter and certificate secret, participant/state checks, 900-second tokens. Local configuration files exist; this does not prove they belong to a dedicated test application. |
| Renewal | Implemented with regression tests; native operation unverified | `src/services/rtcTokenRenewal.js`, `rtcService.js`, `VideoCallScreen.js`: early renewal, same-identity validation, bounded failure and teardown. Require two successful native renewals per device in a 32-minute call. |
| Accounting | Existing behavior preserved | `callRecovery.js` writes wallet, compatibility balance, per-increment ledgers, Host pending and platform totals transactionally. Device reconciliation is still required. Recharge reversal remains a documented unresolved issue; exclude it from this test. |

## Index-to-query review

| Query/source | Required fields/scope | Repository result |
|---|---|---|
| Incoming listener, `src/services/callService.js` | `calls`, COLLECTION; participantIds CONTAINS, receiverId ASC, status ASC, createdAt DESC; limit 1 | New four-field definition in `firestore.indexes.json` matches actual filters/order. The old three-field definition alone is insufficient. Regression test in `src/services/__tests__/incomingCallService.test.js`. Deployed readiness not checked. |
| Quick Match candidates, `functions/src/quickMatchService.js` | `users`, COLLECTION; hostStatus.isApproved ASC, hostStatus.availability ASC; limit 40 | New definition matches. No role filter remains, so legacy-role approved Hosts are eligible. Existing role/availability index retained. |
| Quick Match Host offer, same backend file, `offer()` | `requests`, COLLECTION_GROUP; offeredHostId == uid AND status == offering; limit 1 | **Gap:** no matching collection-group composite or group-scope field overrides declared. Existing `requests` cloud indexes were not inspected. A fresh staging environment requires an appropriate group-scoped index. |

Prepare this additional definition in a later focused index change, with a regression test, before cloud staging verification:

```json
{
  "collectionGroup": "requests",
  "queryScope": "COLLECTION_GROUP",
  "fields": [
    { "fieldPath": "offeredHostId", "order": "ASCENDING" },
    { "fieldPath": "status", "order": "ASCENDING" }
  ]
}
```

No index file was changed or deployed during this preparation. Filtered collection-group queries need corresponding group-scoped indexing ([Firebase index guidance](https://firebase.google.com/docs/firestore/query-data/index-overview)). Firestore Emulator does not enforce compound indexes ([emulator limitations](https://firebase.google.com/docs/emulator-suite/connect_firestore)). Therefore a successful emulator Quick Match run is insufficient: in a separately provisioned staging project, apply reviewed indexes and wait until READY, then execute the three exact queries with synthetic fixtures. Never use the current default project implicitly.

## Local validation

Unit checks use mocks/in-memory services and do not establish live Firebase, Agora or physical-device success.

- JavaScript parser: 296 `.js`/`.cjs` files under `src` and `functions/src` parsed with Babel/JSX; zero syntax failures.
- Expo offline dependency check: exit 0, dependencies reported up to date; Expo explicitly warned offline validation is unreliable. This is not an online compatibility guarantee.
- Gradle offline wrapper/version: passed, 9.4.1. `android/gradlew.bat --offline :app:assembleDebug --console=plain` FAILED after 7m46s at `:expo-dev-launcher:compileDebugKotlin`: `kotlin-serialization-compiler-plugin-embeddable:2.2.10` was unavailable in the offline cache. 468 tasks were considered (38 executed, 430 up-to-date). This does not establish an application Kotlin defect. Resolve the dependency through a controlled online build in the isolated copy, then rerun compilation; additional errors may emerge. No installable test APK was verified. The PowerShell log-tail wrapper returned success, but Gradle's explicit BUILD FAILED result is authoritative.
- ADB inventory: passed; zero devices connected.
- Full Jest regression suite: **94 suites passed, 1,081 tests passed, zero failed**, 275.149 seconds. Command: `node node_modules/jest/bin/jest.js --runInBand --watch=false --roots src functions/src`. Separate `--listTests` discovery confirmed all 94 suites. The initial workspace-wide invocation was interrupted after returning no progress; the completed rerun limited discovery to the two application test-source directories. This preserves the app and backend suites without scanning generated Android files/backups. A log-redirection retry encountered a Windows file lock; the successful rerun used a separate log.
- TypeScript/lint: no configured typecheck or lint script in `package.json`; no such pass is claimed.
- Emulator security/integration scripts: not executed against the current project. They can write fixtures and must first be reviewed/routed to the isolated environment. Native audio/video, 32-minute renewal, deployed indexes, credentials and device financial reconciliation remain untested.

## Required order before execution

1. Establish the demo-project execution copy, isolated native config and dedicated Agora test configuration; verify all emulator connections and failure behavior.
2. Complete the native build and install its verified APK on two dedicated phones; confirm permissions and local routing.
3. Create the specified synthetic Consumer/Hosts, run client security denials, and use a guarded local bonus grant. No new endpoint and no production record changes.
4. Execute the full device plan, capture sanitized evidence and reconcile accounting. Distinguish emulator observations from staging cloud verification.
5. Close the Quick Match group-index gap and verify indexes/rules/functions in separately provisioned staging before considering any production rollout.

Deliverables for this task: this readiness report, `AMIRA_TWO_DEVICE_TEST_PLAN.md` and `AMIRA_TEST_ENVIRONMENT_REQUIREMENTS.md`. They describe preparation and remaining blockers, not completed device certification.
