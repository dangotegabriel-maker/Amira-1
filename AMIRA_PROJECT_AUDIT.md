# Amira project audit

Audit date: 21 November 2026 (UTC). Scope: the existing working tree at `C:/Users/NiBS-GA/Amira-1`, including uncommitted work.

## Executive assessment

This is Amira: `package.json` names `amira-app`, `app.json` names Amira, and the application implements Consumer/Host navigation. It is a substantial Expo/Firebase application under development, not merely the mock application described by the README. It is **not yet a verified commercial paid-calling platform**.

The strongest existing work is session isolation, role-based navigation, private/public profile boundaries, transactional text messaging, call lifecycle/accounting, gift accounting, rewards, and server-owned financial changes. However, Consumers cannot buy the currency in this version, Hosts cannot withdraw earnings, and there is no administrative application or complete approval workflow. Real audiovisual calling was not demonstrated in this audit.

The confirmed business model calls the purchased currency **diamonds**. Current screens and accounting predominantly call it **Credits**, with older `coins`, `COINS`, and currency fields still present. Do not interpret these names as separately approved currencies or silently migrate balances. See `src/config/pricing.js`, `src/screens/main/WalletScreen.js`, `src/context/UserContext.js`, and `functions/src/creditDomain.js`.

Companion reports:

- [Feature and screen inventory](AMIRA_FEATURE_INVENTORY.md)
- [Technical issues and evidence](AMIRA_TECHNICAL_ISSUES.md)
- [Recommended next steps](AMIRA_RECOMMENDED_NEXT_STEPS.md)

## Evidence and classification rules

| Classification | Meaning in these reports |
|---|---|
| Implemented and verified | A specific behavior was exercised by a passing local check. Its verification scope is stated; this never implies live-service verification. |
| Implemented but unverified | An active implementation exists, but the complete integration/device/user flow was not exercised. |
| Partially implemented | Meaningful implementation exists, but required parts or configuration are absent. |
| Placeholder or mock | Static unavailable UI, sample data, simulated behavior, or a deliberately unavailable adapter. |
| Missing | No implementation for the specified capability was found in this repository. |
| Broken | A concrete inconsistency or failing behavior was established; deployment-dependent risks are distinguished from reproduced failures. |

No complete live Consumer or Host journey is classified as verified. Existing test names and historical reports are not proof of deployment or production behavior.

## Preservation and inspection boundaries

- At the start there were 26 modified tracked files plus untracked development work, including a native Android backup, local scripts, tests, and documentation. These were preserved. The audit adds only the four requested Markdown reports; it does not commit or alter application code.
- No Firebase deployment, cloud/database inspection, security-rule changes, purchases, account creation, media uploads, or calls were performed. Existing emulator data was not read or changed.
- `.env` configuration was checked by variable name/presence and selected feature booleans only. No credential values, personal records, or private media are reproduced here.
- Dependencies were not installed or upgraded. No native prebuild, Gradle build, EAS build, migration, or application launch was run.
- `functions/check-*.cjs`, `functions/grant-local-test-credits.cjs`, and local persistence scripts were identified but not executed: they are data/service operations, not necessary audit checks.

## Project structure

| Location | Purpose and observations |
|---|---|
| `App.js` | Expo application entry: UserProvider, navigation, startup splash, presence, status bar. |
| `src/navigation/` | Native stack, separate Consumer/Host tabs, route parameter checks. No Expo Router. |
| `src/screens/` | 47 screen files: 13 onboarding, 28 main, 6 Host. Several are dormant and not registered. |
| `src/components/` | 20 reusable component files, including RTC views, incoming calls, gifts, filters, identity, and legacy placeholders. |
| `src/context/`, `src/hooks/` | Authentication/profile bootstrap, message activity, session guards, action locks, keyboard behavior and discovery preferences. |
| `src/services/` | Firebase client calls, realtime listeners, media, identity, discovery, messaging, financial adapters, Agora; also dormant mocks. |
| `src/models/`, `src/utils/`, `src/config/`, `src/data/` | User normalization, domain helpers, rates/feature flags, country/bio catalogs and demo profiles. |
| `functions/src/` | CommonJS Firebase Functions backend: call lifecycle, social/identity services, finance, rewards, matching and scheduled recovery. |
| `shared/` | Shared reconnect configuration; some other call constants/domain rules remain duplicated. |
| `firestore.rules`, `storage.rules`, `firestore.indexes.json` | Client authorization rules and declared indexes; deployed versions unknown. |
| `firebase.json` | Functions runtime, rules paths, local emulator settings. |
| `android/` | Local generated Android project, ignored by Git. New architecture and Hermes enabled. |
| `android-before-sdk58-rebuild/` | Untracked prior Android tree; preserve as migration work, not a second application to ship. |
| `assets/` | Icon, splash, favicon and adaptive icon assets referenced by Expo configuration. |
| `docs/` | Many previous implementation/audit reports. Useful history, but not independent verification of this working tree. |
| `scripts/`, `.local/`, `.expo/`, `dist/` | Local emulator/persistence tooling, local state and generated outputs. Generated output does not prove current source builds. |

No TypeScript application files/configuration, lint configuration, CI workflow, standalone admin frontend, or iOS native project was found in the inspected project source/configuration inventory.

## Frameworks, dependencies and build configuration

Installed versions were read locally, not inferred from current public releases. Full declared/resolved direct dependencies are recorded in the appendix below.

| Area | Observed version/configuration |
|---|---|
| Application | `1.0.0`, JavaScript/JSX, Babel `babel-preset-expo` |
| Expo | Installed `58.0.23`; declared `~58.0.23` |
| React / React Native | `19.3.0` / `0.88.1`; React DOM/test renderer also `19.3.0` |
| Navigation | Native `7.5.1`, native-stack and bottom-tabs `7.21.0` |
| Firebase client | `10.14.1`; declared `^10.14.1` |
| Agora client / token builder | `react-native-agora 4.6.4` / `agora-token 2.0.6` |
| Backend | `firebase-admin 13.5.0`, `firebase-functions 6.4.0` |
| Test frameworks | Root Jest `30.5.2`, jest-expo `58.0.14`; backend Jest `29.7.0` |
| Local execution | Node `22.13.1`, npm `10.9.2`; backend deployment requests Node 20 |

`app.json` configures portrait orientation, Android camera/microphone permissions, iOS usage descriptions, and Expo plugins for assets, camera, date selection, web browser, audio, images, video, status bar and splash. `eas.json` contains development, preview and production profiles. Presence of a production profile does not establish signing, deployment, or store readiness.

`metro.config.js` contains a Firebase-specific package-exports compatibility override. Other dependencies retain normal package exports. `.npmrc` enables `legacy-peer-deps`, so installation can bypass peer dependency enforcement. The direct-dependency peer-range spot check found no missing/incompatible direct peers in the current installation, but this is not a full transitive dependency or vulnerability audit.

`android/app/build.gradle` currently uses debug signing for its local release build. This is a release blocker for that native configuration, not evidence about separately managed EAS credentials. The ignored native tree and untracked backup require careful migration review before a reproducible release.

## Firebase and environment integration

`src/services/firebaseService.js` initializes Firebase Auth, Firestore, Functions and Storage. Native Auth uses AsyncStorage persistence; web uses `getAuth`. Functions use `us-central1`. Signed-in user documents are private under rules; other people are projected through backend identity/discovery functions.

The inspected `.env` enables Firebase emulators and has a configured emulator host. Emulator connections are conditional on both `__DEV__` and `EXPO_PUBLIC_USE_FIREBASE_EMULATORS === 'true'`. Outside that condition the code uses normal cloud Firebase configuration, including hardcoded fallback project settings. A Firebase web configuration identifier is not itself an admin credential; access control must come from rules and backend checks.

Local file observations, not assertions about EAS/cloud environment variables:

- Firebase client settings and Agora public App ID are populated; their validity was not tested.
- Google OAuth client IDs are absent from `.env`; production sign-up therefore has no demonstrated working path in this local configuration. Existing numeric-account login is separate.
- `EXPO_PUBLIC_ENABLE_MEDIA_UPLOADS` is absent; `mediaService` therefore rejects uploads unless a separate process/build environment enables them. Host application media remains required.
- The call simulator flag is absent; it is opt-in and development-only. Demo-host support defaults on in development, but the active Home discovery path uses the server and does not inject `demoHosts.js`.
- Payment credential variable names exist locally, but the payment service does not implement a provider flow. Their presence is not payment functionality.
- Agora server App ID/certificate configuration, deployed Functions, database configuration documents, rules/index deployment and Auth provider setup were not checked against live services.

`firebase.json` binds Auth, Functions, Firestore and Storage emulators to all interfaces, with the emulator UI/hub/logging on loopback. This enables physical-device development but exposes test services to reachable network peers; see issue T15.

## Consumer and Host flow assessment

### Consumer

The active path is Login → authenticated profile bootstrap → Name → Birthday (18+ UI validation) → Gender → Country → Consumer tabs (Home, Match, Messages, Profile). Profile completeness determines the next setup screen; consumers do not gain Host access by choosing a role. Google token sign-in and numeric account/password login have actual Firebase code. Development quick login creates a real Firebase email/password account in the configured environment. Phone/OTP authentication deliberately throws an unavailable error.

Home loads approved Hosts through backend projections; filters and basic matching rank the returned candidates. Profile actions include follow/like, hide/block/report, messaging, gifts and call entry. Messaging supports actual server-written text messages, unread counts, friendship and 24-hour access windows; photo/voice messaging is not implemented as a complete flow. These integrations remain unverified against an actual backend in this audit.

### Host

A Consumer applies through HostApplication. Drafts, bio/interests, public photos/video, five private guided captures and a future payout-method preference are represented. Submission preserves Consumer privileges until approval. Availability, discovery of Consumers, activity/visitors, messaging, call offers and internal pending earnings have meaningful implementations.

There is no application review/approval tool, payout account verification, earnings release workflow, withdrawal request/approval/transfer implementation, or administrative product. Media is disabled in the inspected local file configuration, preventing new complete applications without external configuration. The submitted capture paths alone are not server-verified proof of identity, age or liveness.

## Calling: what exists and what is not proven

Active implementation: `callNavigationService.js` presents automatic-paid-call terms; `callService.js` invokes Functions; `functions/src/index.js` validates call requests, allocates locks and mints participant-only RTC tokens; `VideoCallScreen.js` joins through `rtcService.js`, renders native RTC surfaces, handles media controls, heartbeat/reconnect events and payment state. `callRecovery.js` settles versioned call increments and produces history/financial records. Incoming calls use Firestore subscriptions. Quick Match and sponsored invitations also create call sessions.

The legacy `agoraService.js` is unavailable, but it is not the active RTC implementation. Similarly, `src/config/callFeatures.js` sets transport flags false but is not imported by the active path. It would be incorrect to report that all video calls are disabled solely from that file.

Actual two-party audio/video, permission behavior on devices, deployment credentials, native-module linkage, push/background ringing, network handover and long calls were not tested. Agora tests mock the engine. The client has no token renewal despite 900-second token expiry; there is no separate voice-only call flow. The declared incoming-call index does not match the full current subscription. These prevent an affirmative claim that calling works end to end.

## Money and accounting

- Wallet state separates purchased, bonus and legacy credits plus unallocated spending; `users.wallet.creditBalance` remains a compatibility total. Callable services own grants/spending; direct client wallet mutations throw. Rules reject ordinary client financial changes.
- Recharge has ownership, amount/currency verification, provider reference deduplication and ledger logic in `creditService.js`, but `index.js` supplies an empty package catalog and a provider verifier that always fails. Recharge/payment UI explicitly says unavailable.
- Paid call accounting uses 10-second increments with integer cumulative rounding and connection leases. Current recovery paths update wallet ledger, call transaction records, pending Host equivalents and platform totals transactionally. This is substantial accounting code, not proof of revenue collection.
- Gifts require configured catalog/economics and eligible purchased credits. They atomically write the wallet debit, gift record, Host record, aggregate and message. Legacy/bonus credits alone cannot fund them. A paid recharge path is currently absent.
- Call commission defaults to a development policy (20% platform basis points), explicitly not approved business values. Gifts have separate configured shares. Host balances are credit equivalents with `payoutEligible: false`; they are not cash owed under a completed payout system.
- Recharge reversal deliberately leaves spendable credits unchanged while moving purchased provenance to legacy. This was reproduced with a pure local function call. It is not an adequate commercial refund/chargeback implementation.
- Wallet history exists, but renders many distinct transaction types as “Adjustment”; gift-history and ranking screens are placeholders. No full financial reconciliation/admin reporting system was found.

## Security and operations

Positive boundaries: private own-user reads, server-controlled approval/rates/financial values, participant-only conversation/call reads, backend public identity projections, owned and bounded media uploads, private verification paths, transaction idempotency, and session guards against stale asynchronous results. Evidence is in `firestore.rules`, `storage.rules`, `publicIdentity.js`, financial services and session tests.

Remaining concerns: App Check explicitly disabled, no general callable rate limiter found, broad profile/report payload acceptance, client-only parts of application validation, coarse admin claim privileges, client-reported RTC presence rather than provider-confirmed usage, no complete moderation enforcement/admin audit trail, and no demonstrated account recovery/deletion workflow. Tests do not replace security-rule emulator execution or deployed-rule verification.

## Checks performed and limits

| Check | Result | Interpretation |
|---|---|---|
| Project identity and Git status | Confirmed Amira; existing work preserved | Reports describe current working tree, not only HEAD. |
| Root `npm ls --depth=0 --offline` | Exit 0, direct packages installed | Does not prove every native integration or transitive dependency. |
| Backend `npm ls --depth=0 --offline` | Exit 0 | Four declared direct backend packages installed. |
| Offline Expo compatibility check: `node node_modules/expo/bin/cli install --check` with `EXPO_OFFLINE=1`, `EXPO_NO_DOTENV=1` | Exit 0, “Dependencies are up to date”; tool warned offline validation is unreliable | No network registry validation, upgrade or install. |
| Babel parser + literal relative import check | 296 JS/CJS files parsed; zero syntax failures and zero missing literal relative imports | Covers `src`, `functions/src`, `shared`, entry/Babel/Metro files. Not execution, type checking or full Metro resolution. |
| Direct installed dependency peer-range check | No mismatches/unresolved mandatory direct peers | Local manifest comparison only; not a full npm dependency audit. |
| Root serial Jest: `node node_modules/jest/bin/jest.js --runInBand --watch=false` | **91 suites, 1,049 tests passed**, 194.793 seconds | Includes 72 app suites and the 19 backend suites; mock/pure/UI checks, not live integration. |
| Backend `npm test` | **19 suites, 429 tests passed**, 18.812 seconds | These 429 are included in the root total; do not add totals together. Executed locally under Node 22, not configured deployment Node 20. |
| Pure role comparison | Approved profile with legacy Consumer role recognized as Host canonically, rejected as Host and accepted as Consumer by Quick Match helper | Reproduced inconsistency T06, no database writes. |
| Pure recharge-reversal check | 100 spendable credits before reversal; 100 afterward | Reproduced intentional deferred clawback behavior T07. |
| TypeScript / lint | Not configured | No meaningful project `tsc`/lint task to run; syntax check is not a substitute. |
| Emulator integration scripts | 21 identified, not executed | They write fixtures. Avoided touching current emulator state or starting/reconfiguring services. |
| Native build / device E2E / cloud services | Not run | No actual call, Google login, payment, Host approval or withdrawal verified. |

The initial root `npm test` invocation lost the requested serial flags through the local npm/PowerShell wrapper, launched parallel workers, and reported a 5-second timeout in `messageEntitlementUi.test.js`. Only that audit-owned test process tree was stopped. Direct serial Jest then passed the entire suite without source edits or increased test timeouts. The initial timeout is recorded as runner sensitivity, not a reproduced application failure.

No online vulnerability database scan was performed. Neither the offline dependency check nor passing tests establish that all dependencies are free of vulnerabilities.

## Direct dependency appendix

The tables below are generated from the existing manifests and installed package metadata. They record the inspected installation; they do not recommend version changes.

### Application dependencies

| Package | Group | Declared | Installed |
|---|---|---|---|
| `@expo/metro-runtime` | dependencies | `~58.0.17` | `58.0.17` |
| `@react-native-async-storage/async-storage` | dependencies | `2.2.0` | `2.2.0` |
| `@react-native-community/datetimepicker` | dependencies | `9.2.1` | `9.2.1` |
| `@react-navigation/bottom-tabs` | dependencies | `7.21.0` | `7.21.0` |
| `@react-navigation/native` | dependencies | `7.5.1` | `7.5.1` |
| `@react-navigation/native-stack` | dependencies | `7.21.0` | `7.21.0` |
| `@shopify/flash-list` | dependencies | `2.3.2` | `2.3.2` |
| `clsx` | dependencies | `^2.1.1` | `2.1.1` |
| `eventemitter3` | dependencies | `^5.0.4` | `5.0.4` |
| `expo` | dependencies | `~58.0.23` | `58.0.23` |
| `expo-asset` | dependencies | `~58.0.18` | `58.0.20` |
| `expo-audio` | dependencies | `~58.0.11` | `58.0.11` |
| `expo-auth-session` | dependencies | `~58.0.17` | `58.0.17` |
| `expo-blur` | dependencies | `~58.0.5` | `58.0.5` |
| `expo-camera` | dependencies | `~58.0.14` | `58.0.14` |
| `expo-clipboard` | dependencies | `~58.0.4` | `58.0.4` |
| `expo-dev-client` | dependencies | `~58.0.18` | `58.0.18` |
| `expo-file-system` | dependencies | `~58.0.10` | `58.0.13` |
| `expo-haptics` | dependencies | `~58.0.7` | `58.0.7` |
| `expo-image` | dependencies | `~58.0.18` | `58.0.18` |
| `expo-image-picker` | dependencies | `~58.0.10` | `58.0.10` |
| `expo-screen-capture` | dependencies | `~58.0.6` | `58.0.6` |
| `expo-splash-screen` | dependencies | `~58.0.13` | `58.0.13` |
| `expo-status-bar` | dependencies | `~58.0.4` | `58.0.4` |
| `expo-video` | dependencies | `~58.0.13` | `58.0.13` |
| `expo-web-browser` | dependencies | `~58.0.7` | `58.0.7` |
| `firebase` | dependencies | `^10.14.1` | `10.14.1` |
| `lottie-react-native` | dependencies | `~7.5.0` | `7.5.0` |
| `lucide-react-native` | dependencies | `^1.14.0` | `1.16.0` |
| `react` | dependencies | `19.3.0` | `19.3.0` |
| `react-async-hook` | dependencies | `^4.0.0` | `4.0.0` |
| `react-dom` | dependencies | `19.3.0` | `19.3.0` |
| `react-native` | dependencies | `0.88.1` | `0.88.1` |
| `react-native-agora` | dependencies | `4.6.4` | `4.6.4` |
| `react-native-country-picker-modal` | dependencies | `^2.0.0` | `2.0.0` |
| `react-native-gesture-handler` | dependencies | `~3.3.0` | `3.3.0` |
| `react-native-safe-area-context` | dependencies | `~5.11.1` | `5.11.1` |
| `react-native-screens` | dependencies | `~4.30.1` | `4.30.1` |
| `react-native-svg` | dependencies | `15.16.0` | `15.16.0` |
| `react-native-web` | dependencies | `^0.21.4` | `0.21.4` |
| `react-native-webview` | dependencies | `14.0.1` | `14.0.1` |
| `tailwind-merge` | dependencies | `^2.3.0` | `2.6.1` |
| `@babel/core` | devDependencies | `^7.29.7` | `7.29.7` |
| `@react-native/jest-preset` | devDependencies | `0.88.0` | `0.88.0` |
| `@testing-library/jest-native` | devDependencies | `^5.4.3` | `5.4.3` |
| `@testing-library/react-native` | devDependencies | `^13.3.3` | `13.3.3` |
| `jest` | devDependencies | `~30.5.2` | `30.5.2` |
| `jest-expo` | devDependencies | `~58.0.14` | `58.0.14` |
| `react-test-renderer` | devDependencies | `19.3.0` | `19.3.0` |

### Backend dependencies

| Package | Group | Declared | Installed |
|---|---|---|---|
| `agora-token` | dependencies | `2.0.6` | `2.0.6` |
| `firebase-admin` | dependencies | `13.5.0` | `13.5.0` |
| `firebase-functions` | dependencies | `6.4.0` | `6.4.0` |
| `jest` | devDependencies | `29.7.0` | `29.7.0` |
