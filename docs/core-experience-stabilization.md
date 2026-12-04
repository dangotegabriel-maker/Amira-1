# Core experience stabilization

Branch: `upgrade/expo-latest`. Existing Expo migration, emulator tooling and unrelated
working-tree changes were preserved. No Firebase rules, prices, account records,
wallets, dependencies or deployment configuration were changed by this task.

## Implemented fixes

| Issue | Root cause | Implementation files | Fix | Manual verification |
| --- | --- | --- | --- | --- |
| Video call from chat rejected before disclosure | `getMessageIdentity` omitted the persisted Host rate and the client adapter discarded call-profile data | `functions/src/publicIdentity.js`, `src/services/publicIdentityService.js` | Project only a valid persisted `hostProfile.videoRateCredits` for authorized Consumer-to-Host pairs; retain it in the adapter. Invalid rates stay unavailable. | Confirm chat call disclosure on a phone; test actual Agora calling only with a native development build. |
| Android composer gap/jump and loading layout | Navigation inset remained above the keyboard; native measurement callbacks could complete out of order; loading indicator did not reserve the message viewport | `src/hooks/useAndroidKeyboardOverlap.js`, `src/screens/main/ChatDetailScreen.js` | Discard obsolete measurements, remove bottom navigation inset while the Android keyboard is visible, keep viewport measurable and message area flexible. | Both phones, gesture/three-button navigation, multiline input, keyboard show/hide, rotation and empty/loading/error chat states. |
| Follow button and public counts stale | Initial profile response could overwrite the relationship subscription; external relationship changes did not reload social counts | `src/screens/main/UserProfileScreen.js` | Following state comes from the existing relationship subscription. Reload authorized aggregate counts on relationship changes and reject superseded/blocked responses. | Follow/unfollow from both accounts/devices; revisit profiles; block/unblock. Unrelated third-party count changes still refresh when the profile is revisited. |
| Host Following search/metadata missing | Connect projects `countryCode` and flat `interests`, while Following expected `countryName` and nested interests | `src/screens/main/FollowingScreen.js` | Resolve country labels and support both existing projection shapes; omit unavailable status separators. | Search by country/interest, open profile/message, unfollow and revisit. |
| Complete Consumers missing from Connect's bounded candidate window | The 60-record limit was applied before excluding incomplete profiles | `functions/src/hostConnect.js` | Apply the existing completeness condition in the Firestore query before the limit. Retain approval, demo, block and privacy checks. | Reload Connect with local complete profiles; verify Following and focus refresh. |

## Inspected and preserved

- Home, Match and public-profile call entry points already receive the persisted rate through
  `projectHost`. `callNavigationService` uses it for disclosure; `callService.request` sends
  only the Host identifier and terms version. Backend pricing, approval, availability and
  wallet settlement remain authoritative.
- ChatDetail is a root-stack route above the tab navigator. Android already uses native
  resize mode; the fix does not add a second full keyboard-height offset.
- Follow/unfollow continues using the owned Firestore relationship document, with existing
  transactional idempotency, rules and blocking checks. No client aggregate-write shortcut
  was added.
- Connect is Consumer discovery, not a conversation inbox. Existing conversations remain
  in Messages. The candidate limit remains 60; pagination or different ranking is a separate
  product decision.
- Host Activity, pending internal earnings and availability retain their existing backend
  queries, subscriptions, busy-call guard and truthful unavailable/error rendering. No
  additional confirmed defect was found in these paths.

## Regression tests

Final targeted validation: **117 client tests across 13 suites** and **279 backend tests
across 9 suites passed**. The two affected client suites were rerun after correcting the
Following label and updating an old assertion that expected Follow for a subscribed Friends
relationship; all 26 tests in that rerun passed. No targeted failures remain. An earlier
backend invocation named a nonexistent `callDomain.test.js`; the corrected call preflight,
backend and payment-lifecycle suites passed. `git diff --check` and backend syntax checks
also passed (Git emitted only line-ending conversion warnings).

These are unit/component checks with mocked services, not a live emulator or physical-phone
acceptance run. No emulator integration script, production operation or native build was run.

Added: `src/hooks/__tests__/androidKeyboardOverlap.test.js`,
`src/services/__tests__/callNavigationTerms.test.js`,
`src/screens/main/__tests__/followingProjectionUi.test.js`,
`functions/src/__tests__/hostConnect.test.js`.

Extended: `functions/src/__tests__/publicIdentity.test.js`,
`src/services/__tests__/publicIdentityService.test.js`,
`src/screens/main/__tests__/discoveryProfileUi.test.js`,
`src/screens/main/__tests__/messageEntitlementUi.test.js`.

Run the targeted client checks from PowerShell:

```powershell
Set-Location C:\Users\NiBS-GA\Amira-1
$clientTests = @(
  'src/hooks/__tests__/androidKeyboardOverlap.test.js'
  'src/services/__tests__/publicIdentityService.test.js'
  'src/services/__tests__/callNavigationTerms.test.js'
  'src/screens/main/__tests__/discoveryProfileUi.test.js'
  'src/screens/main/__tests__/followingProjectionUi.test.js'
  'src/screens/main/__tests__/messageEntitlementUi.test.js'
  'src/screens/host/__tests__/hostConnectUi.test.js'
  'src/screens/host/__tests__/hostActivityUi.test.js'
  'src/services/__tests__/hostEarningsService.test.js'
  'src/services/__tests__/followHelpers.test.js'
  'src/services/__tests__/callEntry.test.js'
  'src/services/__tests__/callPaymentService.test.js'
  'src/services/__tests__/firebaseEmulators.test.js'
)
node node_modules/jest/bin/jest.js --runInBand --runTestsByPath @clientTests
```

Backend checks (mocked in memory; do not run the separate `.emulator.cjs` scripts against
the current development accounts):

```powershell
Set-Location C:\Users\NiBS-GA\Amira-1\functions
$backendTests = @(
  'src/__tests__/publicIdentity.test.js'
  'src/__tests__/hostDiscovery.test.js'
  'src/__tests__/hostConnect.test.js'
  'src/__tests__/socialMessaging.test.js'
  'src/__tests__/hostActivityDomain.test.js'
  'src/__tests__/callPreflight.test.js'
  'src/__tests__/callPaymentLifecycle.test.js'
  'src/__tests__/callBackend.test.js'
  'src/__tests__/creditDomain.test.js'
)
node node_modules/jest/bin/jest.js --runInBand --runTestsByPath @backendTests
```

Phone testing requires separately confirming the current LAN IP and running local emulators.
For UI-only Expo Go checks, stop only an existing Metro process before starting:

```powershell
Set-Location C:\Users\NiBS-GA\Amira-1
npx.cmd expo start --go --lan --clear
```

With an already installed compatible native development build, use
`npx.cmd expo start --dev-client --lan --clear` for Agora testing. This task did not create
a native build or validate real camera, microphone, RTC transport or phone keyboard geometry.

No lint/typecheck script, ESLint configuration or TypeScript project was found. Jest
transforms cover changed client modules; whitespace checks are run separately.
