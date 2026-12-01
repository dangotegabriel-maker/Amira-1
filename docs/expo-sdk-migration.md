# AMIRA Expo SDK 58 migration — 2026-10-22

Status: dependency migration and local validation complete. Limited Expo Go testing is conditional on an available SDK 58-compatible client and running local emulators. Full video-call testing requires a custom development build; native compilation and phone testing remain unverified.

## Current CP33 checkpoint (2026-11-09)

See [CP33 stabilization results and two-phone checklist](cp33-expo-stabilization.md). That checkpoint supersedes the historical setup commands below for the current session: preserve the existing `amira-db680` emulators/accounts, do not switch to a demo project, and do not regenerate or build Android. Current installed Expo is 58.0.23 and React Native is 0.88.1. The original migration record below is retained for history.

## Verified target

Expo SDK 58 is officially stable (October 15, 2026). Its documented requirements are Node 22.13.x minimum, React 19.3.0, React Native 0.88, Android 7+, compile SDK 37 and target SDK 36. Local Node 22.13.1 is compatible. Installed Expo resolves to 58.0.17.

Sources: [SDK requirements](https://docs.expo.dev/versions/v58.0.0/), [SDK 58 release](https://expo.dev/changelog/sdk-58), [incremental upgrade procedure](https://docs.expo.dev/workflow/upgrading-expo-sdk-walkthrough/), [SDK 55](https://expo.dev/changelog/sdk-55), [SDK 56](https://expo.dev/changelog/sdk-56), [SDK 57](https://expo.dev/changelog/sdk-57).

Branch remains `upgrade/expo-latest`, starting HEAD `002eda8`; safety tag `pre-expo-upgrade-cp33` exists. No commits, pushes, merges, deployments, EAS builds, billing changes, credential edits, or production-data operations were performed. Functions source, lockfile, Node 20 runtime declarations, financial contracts, Firestore/Storage rules and indexes are unchanged.

## Changed files and reasons

- `package.json`, `package-lock.json`: incremental SDK 54 → 55 → 56 → 57 → 58; Expo-selected native versions, React Navigation 7 for screens 4, matching React renderer, required React Native Jest preset, development-client and splash-screen dependencies. Jest 29 discovery patterns are explicit because Jest 30 otherwise mistakes standalone emulator scripts for Jest suites.
- `app.json`: supported splash plugin with the same asset/color/resize mode; Expo-required audio/image/video/status-bar plugins; keyboard resize setting moved under Android. Background audio/recording explicitly disabled to avoid adding an unintended background feature.
- `metro.config.js`: retain Firebase 10's native-entrypoint workaround only for Firebase, allowing package exports required by React Native 0.88.
- `src/services/firebaseService.js`, `callService.js`: centralize development emulator connections for Auth, Firestore, Functions and Storage; remove hardcoded LAN fallback and fail clearly when emulator mode lacks a host.
- `.env.example`, `firebase.json`: document explicit local host; configure Auth on 9099 and Storage LAN access on 9199. Existing ignored `.env` was not changed.
- `ChatDetailScreen.js`, `UserProfileScreen.js`, `VideoCallScreen.js`: explicit Navigation 7 `pop: true` preserves existing chat/profile return behavior and call-overlay identity.
- `RechargeHubScreen.js`, `PaymentScreen.js`, `PaymentMethodScreen.js`: Android-compatible safe-area view for mandatory edge-to-edge. Payment-unavailable safeguards remain intact.
- `routeSafety.test.js`, `callPaymentUi.test.js`, `messageEntitlementUi.test.js`: exercise the new navigation action signature while retaining route-stack and payment assertions.
- New `src/services/__tests__/firebaseEmulators.test.js`: verify all-service emulator routing, missing-host failure and normal-mode behavior.
- This report. Babel remains on `babel-preset-expo`; no TypeScript/lint configuration or scripts existed.

## Validation

- npm installations completed through each SDK; Expo dependency checks passed at 55, 56, 57 and 58.
- SDK 55 checkpoint: Doctor 20/20. Jest 1,029/1,030 passed; one 30-second cold-transform timeout. The unchanged discovery/profile suite rerun passed all 22 tests.
- SDK 58 Doctor initially rejected legacy splash configuration; fixed with the supported plugin. Final Doctor: **20/20 passed**; dependency check passed.
- Initial Android export failed because global package-export disabling prevented resolving React Native's private interface. Scoped workaround fixed it. Final export: **3,196 modules**, 5.4 MB Hermes bundle; source map confirms `@firebase/auth/dist/rn` is selected.
- Final root Jest run: **85/87 suites, 1,028/1,030 tests passed**, zero skipped. The two failures were a first-render 30-second timeout and an outdated navigation-call assertion. Updated only the latter to include Navigation 7 `pop: true`; both suites then passed **51/51 tests** in 12 seconds. All 87 suites / 1,030 tests have passing results across the full run and targeted rerun (the root run includes Functions tests). The timed-out test was unchanged; no timeout increase or test bypass. Results are saved in ignored `.expo/upgrade-jest-results.json` and `.expo/upgrade-jest-rerun-results.json`.
- Separate Functions Jest: **18 suites / 420 tests passed**, executed with local Node 22.13.1; this does not verify execution under Node 20 or change the declared Node 20 runtime.
- JavaScript syntax parsing: **271 files passed**. No configured TypeScript or lint command to run. `git diff --check` passed.
- Audit: 55 advisories (27 moderate, 26 high, 2 critical; critical packages: shell-quote and websocket-driver). No broad audit fixes applied. Existing `legacy-peer-deps=true` is retained; native/physical-device compatibility is not established by dependency checks.
- No emulator listeners were found on 9099/8080/5001/9199. Standalone emulator scripts were inadvertently discovered by Jest 30, failed as non-Jest suites and the run was interrupted; their original separate execution model is restored. No emulator integration/rules run completed. Native compilation, real OAuth, Agora and phone tests remain unrun.

Principal commands executed (PowerShell uses `.cmd` because npm's `.ps1` is blocked):

~~~powershell
npm.cmd view expo@58 version engines --json
npm.cmd view expo@56 version --json
npm.cmd view expo@57 version --json
npm.cmd view react-native@0.88.0 engines --json
npm.cmd install expo@^55.0.0
npm.cmd install expo@~56.0.24
npm.cmd install expo@~57.0.31
npm.cmd install expo@~58.0.16
# After each SDK installation:
npx.cmd expo install --fix
npx.cmd expo install --check
npx.cmd --yes expo-doctor
npm.cmd install --save-dev react-test-renderer@19.2.0
npm.cmd install --save-dev --save-exact react-test-renderer@19.3.0
npx.cmd expo install expo-dev-client @react-navigation/native@7.5.1 @react-navigation/native-stack@7.21.0 @react-navigation/bottom-tabs@7.21.0
npx.cmd expo install expo-splash-screen
npm.cmd install --save-dev --save-exact @react-native/jest-preset@0.88.0
npm.cmd test -- --runInBand --silent
npm.cmd test -- --runInBand --silent --runTestsByPath src/screens/main/__tests__/discoveryProfileUi.test.js
npm.cmd test -- --runInBand --silent --json --outputFile=.expo/upgrade-jest-results.json
npm.cmd test -- --runInBand --silent --runTestsByPath src/screens/main/__tests__/callPaymentUi.test.js src/screens/main/__tests__/messageEntitlementUi.test.js --json --outputFile=.expo/upgrade-jest-rerun-results.json
npm.cmd test --prefix functions -- --silent
npx.cmd expo export --platform android --output-dir .expo/upgrade-android-export --max-workers 2 --source-maps
npm.cmd audit --json
~~~

Read-only Git/config/source inspections and Babel-parser syntax checks were also run. Initial npm registry access was sandbox-blocked and succeeded with reviewed expanded permissions. Earlier full baseline test run was interrupted after stalling during cold transforms. A targeted SDK 58 test invocation exposed the missing Jest preset, which was installed rather than bypassed. The subsequent full invocation exposed Jest 30's expanded .cjs discovery; the original Jest 29 patterns were restored per https://jestjs.io/docs/upgrading-to-jest30. Validation commands used `EXPO_NO_DOTENV=1` to avoid loading local credentials; exports are ignored local artifacts, not test-phone builds.

## Two Android phones: exact next steps

1. Use two Android 7+ devices on the same trusted Wi-Fi as this computer. Keep Node 22.13.1 for Expo; provision a separate Node 20 environment for Functions runtime validation. Install the required Android SDK 37 build tooling before native compilation.
2. Put test settings in ignored `.env.local`: set all Firebase fields to an isolated `demo-amira-upgrade` project (project ID, auth domain, bucket, app ID, sender ID and emulator-only API key), `EXPO_PUBLIC_USE_FIREBASE_EMULATORS=true`, and `EXPO_PUBLIC_FIREBASE_EMULATOR_HOST` to this computer's reachable hostname/LAN address **without scheme or port**. Do not commit that address. Keep `EXPO_PUBLIC_ENABLE_CALL_SIMULATOR=false`. Restart Metro after environment changes. Do not reuse production accounts/data or assume existing login sessions are emulator accounts.
3. Ensure Firebase CLI and a compatible Java runtime are available. Start only local services:
   `npx.cmd firebase-tools emulators:start --project demo-amira-upgrade --only auth,firestore,functions,storage`
   Verify all four ports are listening and reachable from both phones before login. Create separate test users and isolated test fixtures using the emulator UI. Confirm local server parameters/secrets are available before exercising Functions; never place the Agora certificate in `EXPO_PUBLIC_*`. Emulator ports must stay on the trusted network. No deploy command is needed.
4. **Limited Expo Go testing:** check [official Android Expo Go downloads](https://expo.dev/go) for an SDK 58-compatible client and install the exact same release on both phones. The SDK 58 announcement still describes a delayed Play Store rollout; store availability was not verified on devices. If a compatible official client is unavailable, use a development build. Start `npx.cmd expo start --go --lan --clear`; both phones scan the same server QR. Test onboarding, discovery, profile, navigation, messages and permitted media against emulators. Google OAuth redirect behavior requires separate validation; do not treat Expo Go as full authentication coverage.
5. **Full testing, including Agora:** use a custom development build on both devices. The ignored `android/` directory still comes from SDK 54 and was preserved. Back it up and review any native customizations before regeneration. For a local build, after verifying `.expo/android-sdk54-backup` does not already exist:

~~~powershell
Move-Item -LiteralPath .\android -Destination .\.expo\android-sdk54-backup
npx.cmd expo prebuild --platform android
# Compare/reapply intentional native customizations from the backup first.
npx.cmd expo run:android --no-bundler --device
# Select the first phone above; install the same generated APK on the second:
adb -s SECOND_PHONE_SERIAL install -r .\android\app\build\outputs\apk\debug\app-debug.apk
npx.cmd expo start --dev-client --lan --clear
~~~

These native build commands are next steps, **not commands executed during this migration**. Do not create an EAS build without explicit approval. Validate camera/microphone permissions, both video surfaces and audio directions, rejection/cancellation, reconnection, background/foreground, call overlays, paid-call consent/settlement and duplicate-action safeguards using test-only accounts and credentials. Check all screen edges, keyboard resizing and media playback on both phones. Native splash appearance needs a release-build check; the existing splash asset is 1×1 and was preserved.

## Remaining limits

Agora 4.6.4 is not bundled in Expo Go. Neither this upgrade nor simulated calls makes real Agora calling work there. Its native compatibility with RN 0.88 remains unverified until a development build compiles and two-device calling passes. Other installed native dependencies have Expo Go integrations, but must match its SDK 58 runtime. Firebase uses the JavaScript SDK, not React Native Firebase.

Auth/Storage previously remained live despite the emulator flag; the new development routing intentionally eliminates that partial isolation. Emulator accounts and data must now be prepared. Firebase billing remains unavailable: no Functions/Storage deployment or paid service was enabled, and local success cannot establish production backend availability. Dependencies with audit advisories need a separate reviewed security update before production release.

## Resolved version changes

Versions below are from the before/after lockfiles, so they may differ from manifest version ranges. Agora remains 4.6.4; Firebase JS remains unchanged; Functions dependencies remain unchanged.
| Package | Before | After |
|---|---|---|
| @expo/metro-runtime | 6.1.2 | 58.0.15 |
| @react-native-community/datetimepicker | 8.4.4 | 9.2.1 |
| @react-navigation/bottom-tabs | 6.6.1 | 7.21.0 |
| @react-navigation/native | 6.1.18 | 7.5.1 |
| @react-navigation/native-stack | 6.11.0 | 7.21.0 |
| @shopify/flash-list | 2.0.2 | 2.3.2 |
| expo | 54.0.35 | 58.0.17 |
| expo-asset | 12.0.13 | 58.0.18 |
| expo-audio | 1.1.1 | 58.0.10 |
| expo-auth-session | 7.0.11 | 58.0.14 |
| expo-blur | 15.0.8 | 58.0.5 |
| expo-camera | 17.0.10 | 58.0.12 |
| expo-clipboard | 8.0.8 | 58.0.4 |
| expo-dev-client | not installed | 58.0.14 |
| expo-file-system | 19.0.24 | 58.0.10 |
| expo-haptics | 15.0.8 | 58.0.7 |
| expo-image | 3.0.11 | 58.0.16 |
| expo-image-picker | 17.0.11 | 58.0.10 |
| expo-screen-capture | 8.0.9 | 58.0.6 |
| expo-splash-screen | not installed | 58.0.11 |
| expo-status-bar | 3.0.9 | 58.0.4 |
| expo-video | 3.0.16 | 58.0.12 |
| expo-web-browser | 15.0.11 | 58.0.6 |
| lottie-react-native | 7.3.8 | 7.5.0 |
| react | 19.1.0 | 19.3.0 |
| react-dom | 19.1.0 | 19.3.0 |
| react-native | 0.81.5 | 0.88.0 |
| react-native-gesture-handler | 2.28.0 | 3.3.0 |
| react-native-safe-area-context | 5.6.2 | 5.10.1 |
| react-native-screens | 4.16.0 | 4.30.0 |
| react-native-svg | 15.12.1 | 15.16.0 |
| react-native-web | 0.21.2 | 0.21.4 |
| react-native-webview | 13.15.0 | 14.0.1 |
| @babel/core | 7.29.0 | 7.29.7 |
| jest | 29.7.0 | 30.5.2 |
| jest-expo | 54.0.17 | 58.0.12 |
| react-test-renderer | 19.1.0 | 19.3.0 |
| @react-native/jest-preset | not installed | 0.88.0 |
