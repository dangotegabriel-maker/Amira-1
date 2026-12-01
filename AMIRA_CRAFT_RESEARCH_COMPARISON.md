# Amira / Craft Anything research comparison

Prepared 23 November 2026. Read directly from `research/craft-anything/` and compared with Amira's reports and targeted current source. No app or service changes were made. This is a comparison of evidence and proposals, not a Cherry runtime audit.

## Accessible material and evidence limits

| Local research file | Accessible / reviewed content | How it is used |
|---|---|---|
| [blueprint.txt](research/craft-anything/blueprint.txt) | Yes. Original product brief, feature families, journeys, rules, proposed architecture/data/API design, finance examples and acceptance gates | Source of candidate requirements; every `[PROPOSAL]` remains a proposal. Its `[CONFIRMED]` label means the report describes static findings, not live behavior. |
| [feature-checklist.txt](research/craft-anything/feature-checklist.txt) | Yes. MVP/Paid/Later acceptance checklist | Map to existing work; unchecked boxes describe the proposed new app, not missing Amira implementation. |
| [implementation-roadmap.txt](research/craft-anything/implementation-roadmap.txt) | Yes. Phases 0–6, assumed staffing and 18–26-week planning estimate | Reorder around Amira's current state. Do not import the estimate or treat it as a delivery commitment. |
| [MECHANICS.md](research/craft-anything/MECHANICS.md) | Yes. String evidence, failed reference/pseudocode attempts and unresolved rules | Explicit limit on claims about prices, billing, token lifetime, settings, messages and verification. |
| [index.html](research/craft-anything/index.html) | Yes. Read as static HTML content, not executed. Includes the blueprint, 12-section reference analysis, mechanics and evidence links | Supplies the reference appendix missing from the plain-text handoff. Its visual styling is a report, not Cherry UI screenshots. |

Only those five files are present in the supplied research directory. Referenced raw evidence files (`evidence/manifest.json`, `flutter.json`, `graph.json`, `snapshot.json`, `string-hints.json`, `assets.json`, `fonts.json`, `decompilation.json`), `report.json`, reproduction/build scripts and captured APK/native binaries are not included there. No independent decompilation, hash verification of the original APK, provider traffic inspection or Cherry walkthrough was performed. Their findings can be attributed to the report, but not claimed as independently reproduced here. No separate screenshots or verified backend contracts were available in this bundle.

The HTML describes Cherry 1.6.0 as Flutter/Dart with Agora RTC/RTM and billing/notification components. That is the research's static-package claim; it does not establish Cherry's active services or require Amira to use its architecture. `MECHANICS.md` says business formulas and defaults remain unresolved; failed pseudocode probes and runtime offsets did not recover them. Host payouts, distinct voice-only calling, encryption guarantees and the meaning of AI/AIV modules remain unknown. Do not turn those unknowns into product facts.

## Amira evidence used

Read `AMIRA_PROJECT_AUDIT.md`, `AMIRA_FEATURE_INVENTORY.md`, `AMIRA_TECHNICAL_ISSUES.md`, `AMIRA_RECOMMENDED_NEXT_STEPS.md`, `AMIRA_DEVICE_TEST_READINESS.md`, `AMIRA_TWO_DEVICE_TEST_PLAN.md`, `AMIRA_TEST_ENVIRONMENT_REQUIREMENTS.md` and `AMIRA_BUILD_READINESS_UPDATE.md`. The last report supersedes older build/index gaps. Targeted current source review included role/Quick Match helpers, token renewal, call/reconnect rules, presence, navigation, discovery, wallet/reversal, gifts and Host earnings.

Verification baseline: the latest milestone recorded 94 suites / 1,082 passing tests, 296 syntax-checked files and a successful ARM64 debug APK. This consolidation did not rerun them. No live journey, store purchase, withdrawal or 32-minute physical-device call was established by that milestone.

## Capability comparison and disposition

“Keep” means preserve existing work, not that the full feature is production verified. “Add” is a proposed gap closure. “Adapt” means use the intention through Amira's model/architecture. References are repository-relative.

| Research topic / source section | Amira evidence and current status | Disposition for Amira |
|---|---|---|
| Accounts, onboarding, private/public fields — blueprint §§4–5 | `src/services/firebaseService.js`, `src/models/userModel.js`, `RootNavigator.js`; active Firebase login/profile/session flow, production configuration and recovery gaps | **Keep + complete.** Configure one supported sign-in path and recovery, trusted eligibility, minimal onboarding and private data boundaries. Do not build parallel custom identity/session infrastructure. |
| Profile media and verification — §§5, 10 | `HostApplicationScreen.js`, `hostApplicationService.js`, `mediaService.js`, `storage.rules`; draft/captures exist, uploads gated, trusted review absent | **Add trusted review.** Validate evidence ownership/existence and approved media; distinguish captures from verified identity/liveness. |
| Discovery filters, freshness and diversity — §5 | `functions/src/hostDiscovery.js`, `hostDiscoveryDomain.js`, `HomeScreen.js`; approved-Host projection/filtering exists, first candidate batch limited to 60 | **Keep + improve.** Cursor/query strategy, fair exposure and language/interests if approved. Measure candidate coverage/read cost before changing infrastructure. |
| Presence expiry — §5 | `src/services/presenceService.js` writes on start/AppState only; `socialDomain.js` freshness expires | **Correct reliability gap.** Refresh/expiry and listener behavior need tests. Presence and manually selected Host availability are different states. |
| Matching consent, expiry, reservations — §§4–5 | `quickMatchDomain.js`, `quickMatchService.js`, `QuickMatchListener.js`; offers, locks and entitlement lifecycle exist; canonical role defect fixed | **Keep + validate.** Test normal and legacy-role approved Hosts, simultaneous offers and refunds/releases. Do not rebuild matching from the unchecked research checklist. |
| Host-offer/incoming queries — checklist matching/calls | `firestore.indexes.json`, `callService.js`, `quickMatchRoles.test.js`, `incomingCallService.test.js`; matching definitions now present and locally checked | **Validate staging.** Manifest completion is not deployed index READY status; no new index implementation is needed for these fixed findings. |
| Reliable text, replay and history — §6 | `messagingService.js`, `functions/src/socialMessaging.js`, `messageEntitlements.js`; transactional text and access logic exist, latest 250 messages only | **Keep + complete.** Explicit paging, recovery, honest state labels and push synchronization. Verify idempotency under reconnect and concurrent devices. |
| Mutual chat requests — §§4–6 | Existing friendships, Chat Pass/reward and paid-window entitlements are not a generic mutual-request model | **Decision D07.** Consent improvements are useful, but new request gates must coexist with or deliberately migrate current access/refund rules. No silent rewrite. |
| Media chat, translation, voice notes — §6 | Text-only active backend; photo authorization groundwork, unavailable translation, no complete voice-note pipeline | **Defer additions.** Moderation, privacy, retention and access tests before exposure. Research does not confirm Cherry voice notes. |
| Call state machine/scoped credentials/renewal — §7 | `functions/src/index.js`, `callDomain.js`, `rtcService.js`, `rtcTokenRenewal.js`; implemented, local tests and native compilation passed | **Keep + prove on devices.** Long-call renewal, permission failures, duplicate end, reconnect and teardown are acceptance work, not a new RTC rewrite. |
| Voice mode, camera-off, routing and background behavior — §7 | `VideoCallScreen.js` exposes mute/camera switching; backgrounding terminates; no complete voice-only or closed-app ring flow | **Selective additions.** Improve essential in-call controls after native validation. Voice/background support are separate scope, not inferred from Agora inclusion. |
| Reconnect timing — §7 | `functions/src/callRecoveryConfig.js`: 10-second grace, 3-second heartbeat, 12-second lease | **Do not copy 20 seconds.** Research's 20-second grace is proposed. Retain current behavior pending a justified, tested policy change. |
| Independent billing evidence — §§7–8 | `connectionAccounting.js`, `callRecovery.js`, call acknowledgements in `index.js`; server-controlled leases depend on participant evidence | **Strengthen before payouts.** Define provider reconciliation and fraud/dispute evidence. Neither local timers nor a successful APK proves delivered billable media. |
| Purchase lifecycle and refund recovery — §8 | `index.js` supplies an empty recharge catalog and unavailable verifier; `creditService.js` contains foundation logic | **Add missing integration.** Sandbox verification, pending recovery, deduplication and provider notifications are release blockers. Payment provider/channel selection remains D06. |
| Ledger/idempotency — §§8, 11 | `creditDomain.js`, `creditService.js`, `callRecovery.js`, `giftService.js`; provenance, transactional allocations and ledgers already exist | **Preserve + extend.** Do not replace with a SQL double-entry schema by assumption. Define any new ledger invariants and compatibility from existing records first. |
| Continuous per-second formula and holds — §8 | Current version-3 accounting charges started 10-second increments with cumulative integer differences; no equivalent research cap/hold product | **Conflict / D03.** The research's sample 12-diamond rate and 95-second example are illustrative, not Cherry mechanics or Amira terms. Holds/caps require an approved reservation design; never change rounding while polishing UI. |
| Gifts — §8 | `GiftTray.js`, `functions/src/giftService.js`, `giftDomain.js`; atomic records/allocations and purchased-credit eligibility exist, history UI unavailable | **Keep + complete.** Verify funding, price/recipient confirmation, durable delivery, history and reversal exposure. Bonus call fixtures cannot prove gift funding. |
| Closed-loop balance with no initial cash-out — §8 / roadmap Phase 6 | Host `pendingCreditsEquivalent` exists; approved cash/withdrawal/admin workflow absent (`hostEarningsService.js`, `HostEarningsScreen.js`) | **Reject as Amira's complete-release scope.** Consumer diamonds are distinct from Host earnings, but eligible Host withdrawals belong in the owner-confirmed product. Design reviewed payout lifecycle and eligibility; do not imply direct diamond redemption. |
| Reversal and disputes — §8 | `creditDomain.js::reversePurchased`, `creditService.js::reverse`: provenance changes leave spendable value unchanged | **Release blocker.** Approved transactional correction and spent-funds/Host exposure policy before real purchases. Do not call current reversal a complete refund. |
| Wallet receipts — §§8, 13 | `WalletScreen.js`, `creditService.js::history`; generic adjustments and 100-entry boundary | **Improve.** Distinct types, pending/non-spendable semantics, pagination, call/gift/purchase reference and support route. Preserve amount meaning. |
| Block/report/privacy/account deletion — §§5, 13 | Active block/report services and rules; no complete sanctions/case/admin/deletion/recovery product | **Keep + complete core safety.** Server-wide enforcement, staff workflow, least privilege and retention/account lifecycle. Report submission alone is not moderation. |
| Admin and operations — §§12–13 | Broad admin claim, no full operator product; no proven staging/restore/rollback | **Required addition.** Approval, reconciliation, withdrawals, case management, audit trail, monitored incidents and tested recovery. |
| Follows, levels, rewards, VIP, stories — checklist Later | Amira already has follows/levels/reward logic, VIP foundations, visitors and story playback | **Preserve, do not restart.** Validate or gate existing exposure. Defer expansion/purchase-dependent promises rather than delete completed work because research calls it Later. |
| Feed, rooms/games, AI/AIV, coupons/referrals — checklist Later | Moments/referrals placeholders; no complete rooms/AI product | **Defer.** Not needed for the paid Consumer/Host loop. No inferred AI impersonation, recording or game rules; require separate evidence/product decisions. |
| Original visual system/accessibility — §13 | Existing role-specific navigation/screens and components | **Adopt as incremental design work.** Retain routes, create original tokens/wireframes, validate labels/contrast/large text and all error states. Do not copy report styling or Cherry assets. |

## Architectural conflicts resolved for planning

| Research proposal | Resolution |
|---|---|
| Kotlin/Compose Android app; Flutter alternative | Preserve the working React Native/Expo app. There is no demonstrated requirement that justifies a rewrite. |
| PostgreSQL + Redis + WebSocket gateway + Room | Preserve Firebase Auth/Firestore/Functions/Storage, existing listeners and local session patterns. Apply durable recovery/transactions/pagination concepts through this stack. Add infrastructure only for measured constraints. |
| Custom `/v1` REST contracts and session tables | Treat these as requirement examples. Extend existing authenticated callables and rules; do not expose duplicate APIs or bespoke auth merely for blueprint conformity. |
| Four generic destinations Discover/Inbox/Activity/Me | Keep Amira Consumer Home/Match/Messages/Profile and Host Connect/Messages/Activity/Profile. Design improvements do not require a navigation reset. |
| Free initial call product and money later | Use an internal synthetic-credit pilot without real purchases while preserving current accounting. This is a verification gate, not abandonment of Amira's paid model. |
| No initial creator payouts | Incompatible with calling a release complete for Amira. Withdrawals follow approved eligibility and operations gates, and are part of proposed complete R1. |
| 18–26-week plan and 99.5%/98% targets | These are research estimates/targets based on a stated team and test network. Amira has no approved capacity estimate or measured attainment. Use dependency gates; set metric definitions, sample size and thresholds before rollout. |

## Most valuable next improvements

1. Establish demonstrably isolated Firebase/Agora testing and prove the existing call path on two devices, including 32-minute renewal and synthetic accounting reconciliation.
2. Resolve the economy/consent/eligibility decision register; complete trusted onboarding and Host approval with an operator workflow.
3. Close purchase, refund/reversal, wallet-history and gift verification gaps without altering current financial behavior opportunistically.
4. Implement auditable earnings approval and withdrawal operations, supported by moderation, account lifecycle and reconciliation.
5. Apply the original premium direction to existing screens incrementally after their states/contracts are stable. Expand social/content features only after core release gates pass.

The detailed release requirements and dependency order are in the master specification and roadmap. No Cherry business formula or inaccessible evidence has been substituted for an Amira decision.
