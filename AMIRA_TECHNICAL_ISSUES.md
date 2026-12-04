# Amira technical issues

Date: 21 November 2026 (UTC). Inspection only. Severity is relative to a paid Consumer/Host launch. “Confirmed” means local source or a stated local reproduction; it does not mean a live exploit or production incident occurred.

## Release blockers and high-priority issues

### T01 — No working purchase path (critical; partially implemented)

**Evidence:** `functions/src/index.js` constructs `createCreditService` with `packages: {}` and supplies a throwing verifier to `verifyCreditRecharge`. `src/services/paystackService.js` always rejects initialization/verification. `src/screens/main/RechargeHubScreen.js`, `PaymentMethodScreen.js` and `PaymentScreen.js` display unavailable notices.

**Impact:** Consumers cannot purchase diamonds/Credits in the supplied application. Payment credentials in an environment file do not change this. Gift spending also requires purchased provenance which ordinary users cannot currently acquire through checkout.

**Recommended resolution:** Agree the commercial catalog and implement a trusted provider/sandbox integration, idempotent fulfillment, failure recovery and reconciliation before enabling purchase UI. No purchase was attempted in this audit.

### T02 — Withdrawals and approved cash earnings are absent (critical; missing)

**Evidence:** `src/screens/host/HostEarningsScreen.js` explicitly says cash conversion and withdrawals are unavailable. `functions/src/economyDomain.js` and `giftService.js` mark accounting as not payout-eligible. `HostApplicationScreen.js` records only a future payout-method preference. No withdrawal service, callable, collection workflow, payout provider, or withdrawal screen was found in the source/export inventory.

**Impact:** Pending credit equivalents cannot be represented as withdrawable cash. There is no approval, reservation, payout, failure/retry or reversal lifecycle.

**Recommended resolution:** Define reward eligibility, settlement/cash conversion and approval policies before implementing a ledger-backed withdrawal workflow.

### T03 — No administrative product or complete Host approval workflow (critical; missing)

**Evidence:** `RootNavigator.js` and `MainTabNavigator.js` register only Consumer/Host screens. `functions/src/index.js` exports no admin review/approve/payout operations. `firestore.rules` recognizes a broad `admin` custom claim and permits some privileged writes, but this is an authorization primitive, not an admin application.

**Impact:** No review queue, coordinated approval operation, finance dashboard, commission editor, withdrawal management, case-management tooling or administrative audit trail was found. Manually changing Firestore is not a complete operational workflow.

**Recommended resolution:** Build narrowly authorized, auditable admin operations after the account/economy policy is agreed; preserve the existing approval boundary.

### T04 — Local production registration/media configuration is incomplete (high; partially implemented)

**Evidence:** `LoginScreen.js` requires Google OAuth client configuration, absent from the inspected `.env`. Quick account creation is development-only in `devFeatures.js`. `firebaseService.js` phone login and OTP deliberately throw. `mediaService.js` rejects uploads unless `EXPO_PUBLIC_ENABLE_MEDIA_UPLOADS` is exactly `true`; this variable is absent locally. `HostApplicationScreen.js` still requires photos, introduction video and guided captures.

**Impact:** No new production sign-up path was demonstrated in this configuration, and new complete Host submissions are blocked by unavailable media. Existing numeric account login has real Firebase code and is not claimed broken. Build/cloud environment values may differ and were not inspected.

**Recommended resolution:** Validate one supported production registration method and an isolated media environment before assuming onboarding is complete.

### T05 — RTC credentials expire without a renewal path (high; partially implemented)

**Evidence:** `functions/src/callDomain.js` defines `RTC_TOKEN_SECONDS=900`; `getVideoCallRtcCredentials` in `functions/src/index.js` returns an expiry. `src/services/rtcService.js` registers no token-expiry renewal handler and never calls `renewToken`; `VideoCallScreen.js` fetches credentials for joining, not periodic renewal.

**Impact:** Continuous calls beyond token lifetime are not supported robustly and may lose media authorization. No long device call was performed, so the exact runtime failure was not observed.

**Recommended resolution:** Implement and test authorized renewal, denial and retry behavior using two real development clients; include calls longer than 15 minutes.

### T06 — Quick Match contradicts the canonical approval authority (high; broken, locally reproduced)

**Evidence:** `functions/src/accountRole.js` treats `hostStatus.isApproved === true` as authoritative regardless of legacy role text. `quickMatchDomain.js` instead requires `role === 'host'` for Hosts and accepts `role === 'consumer'` unless a different legacy application field says approved. `quickMatchService.js` also queries candidates using `role == 'host'` and calls these helpers during start/respond.

**Local reproduction:** For a synthetic profile with `role: 'consumer'` and approved/online Host status, canonical Host detection returned `true`; Quick Match Host eligibility returned `false`; Quick Match Consumer eligibility returned `true`. No live account was used.

**Impact:** An approved legacy-role Host can be excluded from matching and pass the helper used for Consumer-only Quick Match. Existing tests do not cover this cross-module invariant.

**Recommended resolution:** Reconcile Quick Match with the existing canonical role authority and add cross-module regression cases before changing any stored roles.

### T07 — Recharge reversal retains spendable value (high; partially implemented, locally reproduced)

**Evidence:** `functions/src/creditDomain.js::reversePurchased` explicitly moves purchased credits to legacy without reducing total balance. `creditService.js::reverse` records `affectsSpendable:false`, changes provenance/level records, and is not exposed as a provider webhook in `index.js`.

**Local reproduction:** Grant 100 purchased credits to a synthetic empty wallet, reverse 100: spendable total remains 100.

**Impact:** This is a deliberate foundation limitation, not an implemented cash-refund/chargeback system. Enabling real payments without a policy for remaining value, spent value, Host rewards and negative exposure would create financial loss risk.

**Recommended resolution:** Define and implement genuine refund/chargeback handling, including already-spent balances, before enabling payment collection.

### T08 — Incoming-call query lacks a matching declared composite index (high; deployment-dependent defect)

**Evidence:** `src/services/callService.js::subscribeIncoming` filters `participantIds array-contains uid`, `receiverId == uid`, `status == ringing`, and orders by `createdAt desc`. `firestore.indexes.json` declares a calls index for receiver/status/createdAt but omits the participant array field.

**Impact:** The supplied index manifest does not fully support the current incoming-call subscription; a clean deployed environment may reject it with an index-required error. A manually created cloud index could mask this; deployed indexes were not queried. Emulator/unit tests do not establish production index availability.

**Recommended resolution:** Validate every active compound query against a clean index manifest, including matching/recovery paths, and record the required indexes in a later implementation task.

### T09 — Automatic call charging is not backed by independently verified media usage (high; architectural risk)

**Evidence:** `acknowledgeVideoConnected` in `functions/src/index.js` accepts participant RTC acknowledgements, and `reportVideoCallConnection`/`connectionAccounting.js` manage leases from client events. No Agora usage webhook or independent provider reconciliation endpoint was found. `callNavigationService.js` presents automatic continuation terms.

**Impact:** Server time, transactions and two-party leases are meaningful safeguards, but do not independently prove that billed media was delivered. Modified clients/colluding accounts and disputes need a defined trust model. Terms record a version, while the client displays a rate from an earlier profile read; rate changes between display and server start also need an explicit policy.

**Recommended resolution:** Define acceptable evidence for billing/reward eligibility, preserve agreed pricing terms, and validate provider-side reconciliation and fraud/dispute handling before cash payouts.

### T10 — Host submission validation is not fully enforced at a trusted boundary (high; security gap)

**Evidence:** `src/services/hostApplicationService.js::submit` checks age, public photo/video URLs, evidence count and payout preference on the client. `firestore.rules` checks application ownership/status and five owned evidence path shapes, but not actual object existence, real liveness, adulthood, or all client-required media/payout fields. General user profile update rules do not restrict editable birth date/completeness to server-validated values.

**Impact:** A modified client can submit structurally acceptable but incomplete or fabricated application evidence. This does not allow self-approval—the approval field is protected—but makes an approval process that trusts submissions alone unsafe.

**Recommended resolution:** Validate required evidence and account eligibility in trusted submission/review operations; distinguish camera captures from verified identity/liveness.

### T11 — Business currency and settlement policy are not finalized in code (high; partially implemented)

**Evidence:** `WalletScreen.js` and call/gift UI use Credits; `UserContext.js` retains coins; `firebaseService.js` contains COINS/GHS compatibility fields; `creditDomain.js` exposes currency GHS; `economyDomain.js` labels its 20% call commission a development default. `giftDomain.js` has separately configured gift economics. `pricing.js` defines 25/50/100 credit rate bands.

**Impact:** These are implementation defaults, not confirmation of diamond pricing, cash value, eligible Host rewards or approved commissions. Call allocations may use current economy configuration at settlement (`callRecovery.js`), so policy changes during a call need explicit versioning rules.

**Recommended resolution:** Document diamonds-to-existing-ledger mapping, monetary units, rounding, call/gift commission policy, promotional eligibility and payout approval before changing names or values.

## Operational, security and maintainability issues

### T12 — Callable abuse protection is incomplete (high; security risk)

**Evidence:** `functions/src/index.js` sets `enforceAppCheck:false`; source inspection found authentication/role checks and transaction idempotency but no general per-account/request rate limiter. `firestore.rules` allows report creation without the client service's reason/length allowlist.

**Impact:** Authentication prevents anonymous access to callables but does not prevent automated abuse by signed-in accounts, excessive reads/writes, report spam, or repeated call attempts. No abuse attack was performed.

**Recommended resolution:** Add appropriate attestation, bounded request policies and server-enforced payload limits, preserving development emulator support.

### T13 — Presence becomes stale during a long foreground session (medium; broken by source logic)

**Evidence:** `src/services/presenceService.js` writes on start and AppState changes, with no periodic refresh. `src/utils/socialDomain.js` declares presence fresh for three minutes. `MessageHomeScreen.js` fetches presence when its inbox subscription updates; it does not subscribe to every presence change. The separate `socketService.js` heartbeat does not write to Firestore.

**Impact:** A user who remains active can be shown offline after freshness expires, and presence changes can remain unnoticed until an inbox update. Host manual call availability is a separate field and must not be conflated with this issue.

**Recommended resolution:** Agree presence semantics and test refresh/expiry, app termination and network loss independently of Host availability.

### T14 — Local Android release uses debug signing (high for release; configuration incomplete)

**Evidence:** `android/app/build.gradle` assigns `signingConfigs.debug` to `release`. `.gitignore` excludes the generated Android tree. `eas.json` has a production profile but no evidence of release credentials in the audited source.

**Impact:** This local native configuration is not a production signing setup. No conclusion is made about separately stored EAS credentials.

**Recommended resolution:** Establish a reproducible native release process and verify release signing on an isolated build; preserve the existing native backup until migration work is reconciled.

### T15 — Development configuration can reach unintended services (medium; configuration risk)

**Evidence:** `firebaseService.js` connects emulators only in development with an explicit flag; otherwise it uses cloud configuration/fallbacks. `firebase.json` exposes data emulators on all interfaces. `.env` is ignored, but contains a server payment-secret variable name. No secret value is reproduced here.

**Impact:** A missing flag or release build can address the cloud project; local emulator endpoints may be accessible on the LAN. A frontend workspace secret needs deliberate handling even though a non-EXPO_PUBLIC variable is not evidence of automatic bundle exposure.

**Recommended resolution:** Keep isolated test projects, explicit environment checks, restricted emulator networking and server-only secrets. No credential leak or live mutation was established by this audit.

### T16 — Financial history is incomplete as a user/operations product (medium; partially implemented)

**Evidence:** `WalletScreen.js` labels only recharge and bonus specially; calls, gifts, unlocks/refunds/reversals become “Adjustment”. It does not use `affectsSpendable` when showing a signed amount. `creditService.js::history` returns the newest 100 entries without a pagination cursor. `GiftLedgerScreen.js` and `LeaderboardScreen.js` are unavailable placeholders.

**Impact:** Users cannot reliably interpret all balance movements or inspect older history; a non-spendable provenance reversal may look like a normal debit. There is no full reconciliation/admin reporting interface.

**Recommended resolution:** Define customer-facing transaction types, amount semantics, reference details, pagination and reconciled operator reporting.

### T17 — Bounded discovery and history can silently omit eligible results (medium; partial scalability)

**Evidence:** `hostDiscovery.js` and `hostConnect.js` limit candidates to 60 before eligibility/local filtering; Quick Match queries 40 candidates in `quickMatchService.js`. `messagingService.js` displays the latest 250 messages without older-message pagination. Some inbox subscriptions can request all conversations. `hostDiscovery.js` performs multiple per-candidate reads.

**Impact:** Eligible people beyond the first candidate page may never appear. New/filtered results may be empty despite eligible later records. Read cost and listener payloads grow, while message history is incomplete.

**Recommended resolution:** Introduce explicit pagination and query/index strategy, then measure read cost and fairness with representative synthetic data.

### T18 — Moderation and account lifecycle stop at basic boundaries (high for operations; partially implemented/missing)

**Evidence:** `reportService.js`, `ReportUserModal.js`, `blockService.js`, `hostDiscovery.js` implement real reporting/blocking paths. `moderationService.js` is a dormant in-memory mock. No central suspension/ban enforcement workflow, moderator case lifecycle or appeal/audit product was found. `SettingsScreen.js` disables phone/password changes; no account deletion/password-reset implementation was found in service/export inventory.

**Impact:** Report capture is not report resolution. Access recovery, removals, evidence retention and abuse enforcement are incomplete operational capabilities.

**Recommended resolution:** Implement trusted moderation/account operations with consistent enforcement across calls, messages, discovery and spending, plus user-facing recovery/support.

### T19 — Push/background calling and voice-only calling are missing (medium/high; missing)

**Evidence:** `IncomingCallListener.js` listens while mounted in the app; package/config/export inventory contains no completed push-registration/delivery or native background incoming-call integration. `rtcService.js` enables video; no dedicated voice call screen/service was found. `callFeatures.js` voice flag is false and unused.

**Impact:** Do not promise ringing while the app is closed or a voice-call product based on the existing foreground video flow.

**Recommended resolution:** Explicitly scope supported calling states and add platform-specific integrations only after foreground calls are validated.

### T20 — Legacy code and configuration contradict active behavior (medium; architectural debt)

**Evidence:** `README.md` describes mock Firebase/Agora/Paystack and an older screen flow. `DiscoverScreen.js` and `NudgeInbox.js` contain sample people but are not in the active navigation/import path; `demoHosts.js`, `moderationService.js`, `agoraService.js`, `PaystackWebView.js` are dormant boundaries. `callFeatures.js` and `entitlements.js` disagree with active server behavior. `RewardsScreen.js` calls Quick Matches future features while matching code exists.

**Impact:** Audits or new development based on filenames/README alone can mistake dormant mocks for the active implementation, or reintroduce unsafe legacy paths.

**Recommended resolution:** Later document active ownership, deprecate unused paths deliberately and align product copy/configuration. No legacy files were removed by this audit.

### T21 — Broad schema permissions and coarse privilege management (medium; security hardening)

**Evidence:** `firestore.rules` protects selected financial/approval fields, but general profile updates have no complete allowed-field/type schema; presence reads are allowed to all signed-in users, and some create payloads allow extra fields. Admin claims permit broad user/call/transaction mutations. `storage.rules` makes public profile/gallery/intro media readable to any signed-in user rather than enforcing relationship blocks there.

**Impact:** Private user-document reads are protected, but profile integrity, presence visibility, media privacy and privileged financial edits need explicit product/security policies. A block currently is not a universal revocation of previously available public media.

**Recommended resolution:** Enforce schemas and least privilege at trusted boundaries; define retention and public-media behavior. This is not a claim that ordinary clients can directly edit protected balances.

### T22 — Testing/build assurance has important limits (medium; partial assurance)

**Evidence:** `package.json` provides Jest but no lint/typecheck scripts. Tests include source-string assertions and mocked SDK/UI integration (`rtcService.test.js`, screen tests); 21 `.emulator.cjs` scripts are outside the Jest pattern. Backend deployment targets Node 20 but local tests ran on Node 22. `.npmrc` relaxes peer enforcement. Several backend/frontend files pack complex logic into very long lines (`index.js`, `VideoCallScreen.js`, `socialMessaging.js` and others).

**Impact:** Passing 1,049 tests is meaningful, but not proof of native builds, rules enforcement, production indexes, adversarial transactions, actual RTC or financial correctness under provider failures. Dense code makes sensitive flows harder to review. Initial parallel test execution also timed out; serial execution passed.

**Recommended resolution:** Add focused missing regression/integration coverage, run existing emulator scripts in an isolated fixture environment, and establish reproducible runtime/build checks before widening scope. Avoid rewriting the application merely to satisfy an audit.

### T23 — Paid-message no-reply refunds depend on later activity (medium; partially implemented)

**Evidence:** `functions/src/socialMessaging.js::reconcileNoReply` handles due refunds when invoked by access/message operations. `messageEntitlements.js` defines a 10-minute no-reply deadline. No scheduled message-refund sweeper is exported in `functions/src/index.js` (scheduled work covers calls and sponsored invitations).

**Impact:** A refund becoming due is not the same as a refund being immediately credited while both users are inactive. This is distinct from the recharge reversal limitation T07.

**Recommended resolution:** Define timing guarantees and add an idempotent reconciliation path independent of continued chat activity if automatic refunds are promised.

## Items not established as defects

- Direct dependencies were installed and the inspected JavaScript parsed successfully; no missing literal relative source imports were found.
- The initial UI-test timeout did not recur in the successful serial full run. No source fix was made or inferred from that timeout.
- Cloud rules, indexes, credentials and configuration may differ from files. Their state is unknown, not presumed absent.
- Media/upload failures, native call crashes, actual provider charges, duplicate live settlements, and private-data leaks were not exercised or observed.
- A Firebase client API-key setting is not evidence of admin credential exposure. No secret values are included in these reports.
