# Amira build readiness update

Date: 2026-11-23. Scope: existing Amira-1 working tree, preserving prior changes. No deployment, production data change, account creation, purchase or financial-policy change was performed.

**Result:** missing Host-offer index added with regression coverage; ARM64 Android debug APK successfully built using opt-in Windows build settings; final validation passed 94 suites / 1,082 tests. Production-isolated device testing is still not verified.

## Changes

- `firestore.indexes.json`: added a `requests` composite index with `queryScope: COLLECTION_GROUP`, `offeredHostId ASCENDING` and `status ASCENDING`. All prior indexes and field overrides remain intact; there are now ten composite definitions.
- `functions/src/__tests__/quickMatchRoles.test.js`: added one regression test that invokes the real `createQuickMatchService().offer()` method, captures its collection-group name, filters and limit, and checks the corresponding index definition. It also verifies that the actual query still selects the given Host's `offering` requests with limit 1. Removing the index, using collection scope, or changing the query without updating coverage fails this check.
- `scripts/android-development-build.gradle`: opt-in build settings for shorter generated CMake object paths and a two-job native compile pool. It does not change dependency versions or default builds; pass it explicitly with Gradle `-I`.
- This report records the investigation and validation. No application runtime code, native toolchain versions, lockfiles, accounting logic or commission rules were changed for this task.

The actual query is in `functions/src/quickMatchService.js`, `offer()`: `collectionGroup('requests').where('offeredHostId','==',uid).where('status','==','offering').limit(1)`. There is no explicit sort. This is separate from the `users` candidate query and `calls` incoming listener; their existing indexes were preserved. The new index is only a local definition, not a deployed/READY index. A Firestore emulator cannot prove cloud composite-index readiness; execute the query in an isolated staging project after a separately authorized index deployment.

## Why Kotlin serialization 2.2.10 is required

1. `node_modules/@react-native/gradle-plugin/gradle/libs.versions.toml` declares AGP 9.2.1 and Kotlin 2.2.0. `android/build.gradle` obtains its native plugins through that dependency graph; no new explicit Kotlin override was introduced.
2. The locally cached Maven POM for `com.android.tools.build:gradle:9.2.1` declares a runtime dependency on `org.jetbrains.kotlin:kotlin-gradle-plugin:2.2.10`. This explains the resolved version differing from the RN catalog.
3. Installed Expo autolinking code in `node_modules/expo-modules-autolinking/android/expo-gradle-plugin/expo-autolinking-plugin/src/main/kotlin/expo/modules/plugin/ExpoRootProjectPlugin.kt` and `KotlinVersions.kt` deliberately prefers the resolved Kotlin plugin version. Its included `KotlinVersionsTest.kt` specifically covers the AGP 9.2.1 / Kotlin 2.2.10 case. The build logs explicitly report choosing 2.2.10 instead of catalog 2.2.0.
4. `node_modules/expo-dev-launcher/android/build.gradle` adds and applies `org.jetbrains.kotlin.plugin.serialization` using that same `kotlinVersion`. It therefore requires `kotlin-serialization-compiler-plugin-embeddable:2.2.10` during debug compilation. This is a compiler plugin, distinct from the serialization runtime library. Compiler and serialization plugin versions are coupled ([Kotlin serialization project](https://github.com/Kotlin/kotlinx.serialization)).

The earlier offline failure was explicitly a missing cached compiler-plugin JAR, not a compiler diagnostic proving incompatible application code. Do not force 2.2.0 or randomly upgrade dependencies to bypass it.

## Compatibility evidence

| Layer | Actual configuration | Assessment |
|---|---|---|
| Expo / RN | Installed Expo 58.0.23, RN 0.88.1; Expo's bundled module metadata recommends RN 0.88.1 | RN version aligns with the installed Expo metadata. |
| Development client | Installed expo-dev-client and expo-dev-launcher 58.0.18 | Launcher explicitly uses the resolved Kotlin compiler/serialization plugin version. |
| AGP / Gradle | AGP 9.2.1; `android/gradle/wrapper/gradle-wrapper.properties` selects Gradle 9.4.1 | Matches the AGP 9.2 Gradle requirement in [Android release documentation](https://developer.android.com/build/releases/agp-9-2-0-release-notes). |
| Kotlin / KSP | Actual root configuration prints Kotlin 2.2.10 and KSP 2.2.10-2.0.2 | Installed Expo resolver supports this pair. RN's catalog value alone does not describe the effective compiler. |
| Kotlin support envelope | Kotlin documentation lists KGP 2.2.0–2.2.10 as fully supported through Gradle 8.14 and AGP 8.10.0 | Current Gradle/AGP exceed that published range. This is a support/maintenance risk, not proof that this build must fail. Do not claim universal compatibility even if a debug build passes. [Kotlin compatibility table](https://kotlinlang.org/docs/gradle-configure-project.html). |
| AGP compatibility settings | `android/gradle.properties`: `android.builtInKotlin=false`, `android.newDsl=false` | Existing compatibility opt-outs are retained. Legacy variant API warnings remain; a future AGP upgrade needs deliberate review. |
| Android SDK | Actual build output: compile 37, target 36, minimum 24, build tools 37.0.0, NDK 27.1.12297006 | Local SDK directories were previously found; compilation is the stronger check. |
| JDK | Current wrapper verification: Gradle launcher/daemon JDK 17.0.16. Prior PATH Java inspection reported 21.0.12.1. | Do not confuse PATH Java with the wrapper's selected runtime. No machine-wide Java change was made. |

An online `expo install --check` returned exit 1 and reported newer recommended versions for 13 packages: Expo, expo-asset, expo-audio, expo-auth-session, expo-blur, expo-dev-client, expo-file-system, expo-haptics, expo-splash-screen, expo-status-bar, expo-video, expo-web-browser and jest-expo. Examples: Expo ~58.0.26 and dev-client ~58.0.21. This is newer compatibility guidance, unlike the previous offline check, and is not proof that these updates fix the compiler dependency issue. No packages were upgraded. Review any future SDK patch update as a separate controlled change with regression and native-build checks.

## Android build outcome

An actual development build was invoked from `android` with `gradlew.bat :app:assembleDebug --console=plain`, allowing dependency downloads. `EXPO_NO_DOTENV=1` prevented automatic loading of the project's environment file during tooling execution. No `install`, `publish`, `bundleRelease`, EAS upload or Firebase command was run. This is compilation of the existing native configuration, not certification of a production-isolated device-test APK.

Dependency access succeeded: the previously unavailable `kotlin-serialization-compiler-plugin-embeddable-2.2.10.jar` is now present in Gradle's cache (559,352 bytes). The initial online build subsequently reported a different failure in `:app:buildCMakeDebug[arm64-v8a]`: Ninja could not stat the generated gesture-handler object filename because it exceeded 260 characters. This is a Windows native build path issue, not the earlier missing dependency and not itself a Kotlin incompatibility.

A local-only Gradle init script, `.local/build-readiness-2026-11-23/short-object-paths.gradle`, sets the application CMake argument `-DCMAKE_OBJECT_PATH_MAX=240` for a controlled retry. CMake documents that this setting hashes long object paths ([CMake reference](https://cmake.org/cmake/help/latest/variable/CMAKE_OBJECT_PATH_MAX.html)). The original generated CMake cache used 1024; the retry cache confirmed 240. No registry settings, native dependency versions or generated-directory deletion are involved.

The first path-shortening retry was deliberately interrupted after severe memory pressure with ten concurrent C++ compiler processes; it is not a successful build. A subsequent retry limited Gradle to two workers and CMake's compile pool to two jobs; it was interrupted to narrow the artifact to ARM64 while preserving completed object files. The concurrent Jest run also showed a UI-test timeout and was stopped so tests could be rerun without native compiler contention. These interrupted runs are not counted as passing validation.

**Final bounded ARM64 build: BUILD SUCCESSFUL, exit 0, 11m21s; 512 actionable tasks (25 executed, 487 up-to-date).** Actual successful command used the local diagnostic init script with the three arguments described above, `:app:assembleDebug`, `-PreactNativeArchitectures=arm64-v8a` and `--max-workers=2`. The APK exists at `android/app/build/outputs/apk/debug/app-debug.apk`, size 167,600,687 bytes. ZIP inspection confirms ARM64 native libraries, including `libAgoraRtcWrapper.so` and `libagora-rtc-sdk.so`. The artifact was not installed or launched. Full successful output is in `.local/build-readiness-2026-11-23/build-arm64.log`.

APK SHA-256: `C98C4C220D15C03978A25CF81E4A42A847BF439256FA834DF5A07C7017BB20F2`. Android `aapt2 dump badging` confirms package `com.gabsads.amira`, versionCode 1 / versionName 1.0.0, compile SDK 37, target SDK 36, `application-debuggable`, and native ABI `arm64-v8a`.

Conclusion: the original serialization failure was a dependency-cache problem, now resolved. The next genuine failure was Windows path length, addressed by the opt-in CMake configuration. This exact ARM64 debug configuration compiles successfully; the published Kotlin support-envelope caveat and native runtime/device verification remain. A successful debug build does not certify release builds, other ABIs, cloud isolation or working calls.

The reusable init script in `scripts/android-development-build.gradle` supplies the same three CMake arguments as the local diagnostic script. Reproduce from `android` in PowerShell (compile only, no installation or deployment):

```powershell
$env:EXPO_NO_DOTENV='1'
.\gradlew.bat -I ../scripts/android-development-build.gradle :app:assembleDebug '-PreactNativeArchitectures=arm64-v8a' --max-workers=2 --console=plain
```

This selects an ARM64 development artifact, not a universal four-ABI APK. Verify the intended phones support ARM64 before installation. `EXPO_NO_DOTENV` is a tooling precaution, not an isolation guarantee: the existing native Google-services configuration is still compiled into the artifact. Do not launch against real accounts. A build using plain `assembleDebug` without the init script retains the original path configuration and may reproduce the path error.

Build log: `.local/build-readiness-2026-11-23/build.log` (ignored local artifact). The previous offline run remains recorded in `AMIRA_DEVICE_TEST_READINESS.md` and its dated local log directory.

## Validation

- Regression demonstrated before the fix: one expected failing test for the missing collection-group index; three existing tests in that suite passed.
- Final full app/backend Jest run, performed after native compilation stopped: **94 suites passed, 1,082 tests passed, zero failed**, exit 0, 151.74 seconds. Command: `node node_modules/jest/bin/jest.js --runInBand --watch=false --roots src functions/src --json --outputFile .local/build-readiness-2026-11-23/test-results.json`. Full log: `.local/build-readiness-2026-11-23/tests-final.log`. The new Host-offer index test passed, and the earlier UI timeout did not recur in this sequential run.
- Babel syntax parsing: all 296 JavaScript/CommonJS files under `src` and `functions/src` passed.
- Index JSON parsed successfully: ten composite indexes.
- Online Expo dependency compatibility check: exit 1, newer recommended package versions as described above; no install performed.
- No real-device, deployed-index, emulator-security or live Agora call verification was performed in this task.

## Firebase / Agora development separation

The mechanisms exist, but a safely isolated environment is still unverified:

- `src/services/firebaseService.js` connects Auth, Firestore, Functions and Storage emulators only when `__DEV__` and the explicit emulator flag are both true. Cloud configuration fallbacks still exist. A release/preview build does not inherit safe emulator behavior merely because the flag is set.
- Local inspection of configuration values was summarized as booleans only: emulator flag enabled, host present, native and JS Firebase project IDs match, but the configured project is not a `demo-` project. This does not establish that it is production, but also does not prove test-only ownership or isolation.
- `functions/src/index.js` uses `AGORA_APP_ID` and the `AGORA_APP_CERTIFICATE` secret; local parameter and secret files contain those settings. Their validity and ownership by a dedicated Agora test application have not been verified. No secret values are reproduced here.
- `eas.json` has an internal development APK profile but no dedicated environment separation. Native `google-services.json` and JS Firebase configuration must both be accounted for before installing a test APK.
- Follow `AMIRA_TEST_ENVIRONMENT_REQUIREMENTS.md` and `AMIRA_TWO_DEVICE_TEST_PLAN.md` for a demo-project runtime, dedicated Agora application, synthetic fixtures and safe test-credit procedure. No accounts or credits were created here.

The index gap is resolved in source; cloud deployment/READY status remains outstanding. Physical device connections, test-only configuration, rules verification, two-way media, 32-minute renewal and financial reconciliation remain separate acceptance gates. This report supersedes only the index/build findings in the earlier readiness documents; it does not turn their unexecuted device procedures into verified results.
