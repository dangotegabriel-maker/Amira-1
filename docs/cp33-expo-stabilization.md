# CP33 Expo migration stabilization — 2026-11-09

Branch/HEAD verified: `upgrade/expo-latest` / `002eda8`. Existing tracked changes and untracked files, including `android-before-sdk58-rebuild/`, were preserved. This checkpoint supersedes the historical setup instructions in `expo-sdk-migration.md` for this session. Continue using the existing `amira-db680` emulators and accounts.

## Scope and findings

- Installed versions: Expo **58.0.23**, React **19.3.0**, React Native **0.88.1**, jest-expo **58.0.14**, React Native Jest preset **0.88.0**, Node **22.13.1**. No packages changed in this follow-up.
- Reviewed the migration diff, scoped Metro/Firebase resolver, emulator routing, Navigation 7 return actions, safe-area changes, and installed camera, picker, file and video APIs. No additional upgrade regression was confirmed. Deprecated ImagePicker enums remain supported by the installed package; no speculative API refactor was applied.
- Only this report and a link/current-checkpoint note in `expo-sdk-migration.md` were changed. Existing source fixes and business logic were preserved.

## Validation

- `expo install --check`: dependencies up to date.
- Expo Doctor: **20/20 passed**.
- No TypeScript configuration or typecheck script exists in the app or Functions package; no TypeScript check was invented.
- `git diff --check` passed, with existing LF/CRLF conversion warnings.
- Android JavaScript/Hermes export passed: **3,196 modules**, **6.8 MB** bundle, 17 assets. Output: `.expo/cp33-android-20261109T064616804Z` (Git-ignored). This was bundling only, with dotenv disabled, not an APK build or a bundle for phone testing.
- Full existing root Jest run: **91/91 suites, 1,049/1,049 tests passed**, zero failures or skipped tests (642 seconds). Includes client and Functions unit tests. Results: `.expo/cp33-jest-results.json` (Git-ignored). No standalone emulator integration scripts were executed.

Validation uses the current installed dependency tree; a clean reinstall and native compilation are not verified. Jest mocks native modules and backend access; it does not establish physical-phone or live-emulator behavior.

## Two-phone manual tests

Use the existing Consumer on phone A and approved Host on phone B, both on the current LAN and existing Metro session. Do not edit environment files or reset Firebase for this checklist. If Metro needs a fresh start, stop only its terminal and run `npx.cmd expo start --go --lan --clear` from the repository; leave the Firebase terminal running.

1. Reload both Expo Go clients. Confirm each retains its correct account and role, with no red error screen or missing-native-module error during normal launch. Navigate through all visible bottom tabs and use Android Back; verify header and tab controls remain clear of system bars.
2. On A, open the Host profile, open Message, tap the chat header to return to the profile, then Message again. Android Back should return through the expected screens without duplicate chat stacks. On B, open the same conversation from Messages.
3. On each phone, focus the composer, type several lines, scroll messages, dismiss/reopen the keyboard, then background/foreground the app. The composer and latest messages should remain accessible without overlap or a persistent keyboard-sized gap. Sending one test message each is optional and uses the existing entitlement/charge rules; do not grant Credits to make the test pass.
4. Open an existing public photo and available intro video/story. Check playback, leaving the screen, and background/foreground (no continued off-screen video playback). Open the existing profile media picker, select/cancel and test permission denial if available; cancel without saving. Upload-disabled messaging is an existing feature gate, not an SDK failure.
5. Open wallet/recharge, VIP and gift UI without buying or sending; verify amounts/labels render and existing unavailable-payment safeguards remain. Open Quick Match and back out without accepting a match. On B, open Connect, Activity and Profile, checking scrolling and existing availability/rate presentation without changing them.
6. Record device model, Android/Expo Go version, screen/action and exact error for any failure. Real Agora connection, remote video/audio, Quick Match call connection and paid-call settlement remain **development-build tests**. Do not use Expo Go results to certify these, and do not enable the call simulator as a substitute.

## Repeatable commands

```powershell
cd C:\Users\NiBS-GA\Amira-1
$env:EXPO_NO_DOTENV='1'
npx.cmd expo install --check
npx.cmd --yes expo-doctor
node node_modules/jest/bin/jest.js --runInBand --silent
# JavaScript/Hermes export only; no Gradle or Android regeneration:
$cp33Export = '.expo/cp33-android-' + [DateTime]::UtcNow.ToString('yyyyMMddTHHmmssfffZ')
npx.cmd expo export --platform android --output-dir $cp33Export --max-workers 2
Remove-Item Env:EXPO_NO_DOTENV
# Only if restarting Metro for the phones (loads existing local environment):
npx.cmd expo start --go --lan --clear
```

Expo Go limitations: Agora is not included; native configuration/plugin changes, native splash behavior and a standalone app's permissions cannot be certified in Expo Go. OAuth and native calling still require separate runtime validation. This checkpoint performs no Firebase operations, account/financial writes, snapshot changes, Android build, deployment or commit.
