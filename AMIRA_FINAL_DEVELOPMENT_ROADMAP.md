# Amira prioritised development roadmap

Prepared 23 November 2026. “Final” identifies this consolidated planning deliverable; it is not approval of unresolved business terms, a fixed launch date or authorization to deploy. Preserve the existing application and completed work. Requirements are defined in [master specification](AMIRA_MASTER_PRODUCT_SPEC.md); evidence/dispositions are in [research comparison](AMIRA_CRAFT_RESEARCH_COMPARISON.md).

## Starting point and planning rules

Latest recorded milestone: 94 suites / 1,082 tests passing, 296 syntax-checked JavaScript files, a successful ARM64 development APK, canonical Quick Match roles, token renewal and declared incoming/candidate/Host-offer indexes. Do not schedule those as missing implementations. Native builds and mocked tests do not prove real-device media, deployed indexes, safe environment routing, purchases or withdrawals.

Retain Expo/React Native, Firebase, Agora, current routes and financial fields. No speculative framework upgrade, database migration, new commercial rate, commission change or automatic Credits/coins rename. A later defect fix must state its intended behavior and prove it with a regression; an economic change also needs the applicable approved decision. Never rewrite production records to make a test reconcile.

No duration estimate is assigned: team capacity, provider readiness, launch regions and policy decisions are unknown. Craft Anything's 18–26 weeks assumed two Android engineers, two backend engineers, a designer, dedicated QA and supporting operations/security/moderation. That greenfield estimate is not an Amira forecast. Roles below identify accountability, not available staff or permission to create agents.

## Dependency sequence

| Milestone | Priority | Prerequisites | Deliverable / completion boundary |
|---|---|---|---|
| M1 — Isolated calling proof | P0, first implementation | Dedicated test configuration/credentials; two ARM64-capable Android devices; existing build baseline | Demonstrated real two-party foreground call, long renewal, negative security checks and reconciled synthetic accounting |
| M2 — Product/economy decisions and trusted approval | P0 | Decision work can run alongside M1; integration uses its isolated environment | D01–D08 recorded; supported onboarding/recovery and trusted Host submission/review with initial operator access |
| M3 — Social reliability and safety operations | P0 for safety, P1 for UX | M1; M2 consent/privacy/admin decisions | Accurate discovery/presence, recoverable text, usable receipts/support foundations, enforceable moderation and account lifecycle |
| M4 — Purchases, reversals, gifts and financial operations | P0 commercial blocker | M1 accounting proof; M2 economy/provider decisions; M3 safety enforcement | Complete sandbox purchase-to-spend/refund loop, gift history and operator reconciliation |
| M5 — Eligible earnings and controlled withdrawals | P0 complete-release blocker | M2 eligibility/payout/admin decisions; M3 safety; M4 trusted funding and reversals | Approved/available/reserved earnings, reviewed payout lifecycle and reconciled operator controls |
| M6 — Original experience and release qualification | P1 visual work, P0 release gates | Design studies may start earlier; integration after contracts stabilise; M1–M5 for release | Accessible, coherent existing screens; signed supported release candidate; restore/rollback/incident evidence |
| M7 — Controlled R1 rollout | P0 launch gate | All master-spec Consumer/Host/Admin requirements and decisions; M6 sign-off | Bounded paid release with staffed operations and monitored acceptance evidence |
| M8 — Optional expansion | P2 | Stable R1, demonstrated demand and budget/moderation capacity | Separately scoped social/media/growth additions, not prerequisites for core commerce |

M1 and the decision-writing portion of M2 may proceed in parallel. Payment/withdrawal implementation cannot outrun the decisions it encodes. Basic admin review begins in M2, moderation in M3, finance in M4 and payouts in M5; administration is not deferred until after launch.

## M1 — Recommended first implementation milestone

**Objective:** one trustworthy, repeatable Consumer-to-approved-Host foreground video-call journey in an isolated environment, including the legacy-role Host case, without real money or production access. This closes the largest gap between “code/build passes” and “Amira works.” It does not require redesigning any screen or adopting the research's free-call product policy.

Accountability: mobile/RTC engineer, backend/security engineer and QA; owner supplies test service ownership/access and devices. Reference runbooks: `AMIRA_TEST_ENVIRONMENT_REQUIREMENTS.md`, `AMIRA_TWO_DEVICE_TEST_PLAN.md`; use the later build command in `AMIRA_BUILD_READINESS_UPDATE.md` where older native instructions differ.

| Work item | Implementation/preparation | Observable acceptance |
|---|---|---|
| M1.1 Explicit environment boundary | Inspect JS/native/backend configuration together; implement or configure a demonstrably fail-closed test setup; dedicated Agora test app; isolated Firebase demo/emulators and separately scoped staging where required | Missing/mismatched config fails; disabled emulator cannot silently contact live services; no production credential or account in fixtures; client and Functions project identities agree |
| M1.2 Reproducible test build | Retain Windows build helper; rebuild using verified test configuration; confirm package/signature/install-data isolation and supported device ABI | Two physical devices run the intended build with permitted camera/microphone access; current APK alone is not accepted as test-isolated |
| M1.3 Synthetic fixture tooling | Consumer, approved Host and approved legacy-role Host; guarded local seed/bonus allocation with project/host/UID allowlists and fixture markers | Repeat seeding/granting is idempotent; negative guard tests reject other projects/hosts/accounts; no callable credit-grant endpoint; existing real/emulator records untouched |
| M1.4 Rules and query checks | Execute reviewed emulator tests with authenticated clients; in a separately authorized staging task verify declared indexes are READY and execute exact queries | Cross-account reads, self-approval, wallet changes and nonparticipant token requests fail; incoming and both Quick Match queries work with the declared indexes. Emulator alone cannot pass the index gate |
| M1.5 Two-device calling matrix | Consumer login/discovery; Host availability; Quick Match and direct call; accept/reject/cancel/no-answer/busy; mute/camera switch; permission denial; outages/background/end | Observed two-way media, correct terminal states, no stale rejoin, no double allocation, released locks and a successful subsequent call. Existing background termination is documented, not mistaken for background calling |
| M1.6 Long-call and accounting proof | At least 32 connected minutes with two actual native renewals on each device; separate refresh-failure and reconnect cases; baseline/after ledger snapshots | Same call/channel/UID identity on renewals, no credential leakage, correct teardown on failure. Consumer debit equals Host plus platform allocation for the controlled fixture; histories and compatibility wallet agree; retries do not change totals |

Required artifact: a dated execution record with source/build fingerprint, sanitized device/network information, scenario expected/actual results, renewal timestamps/result codes, synthetic ledger reconciliation and explicit failures. Preserve the distinction between emulator, staging and device evidence. No skipped critical case may be recorded as passed.

**M1 exit:** all applicable two-device plan T01–T14 cases pass, security negatives pass, environment isolation is evidenced, and staging query/index validation is recorded before a cloud pilot. If credentials/devices/staging access remain unavailable, finish safe local preparation and list the exact blocked gates; do not simulate their success. Gift purchase provenance, real payments, cash earnings and payouts are outside M1.

## M2 — Decisions, onboarding and trusted Host approval

Complete master-spec D01–D08 with owner, finance, safety and operations; keep unresolved choices visibly blocked. Adults-only is the planning recommendation, not proof of existing server age assurance. Confirm one supported registration/recovery method; do not expose development quick-login as the production solution.

Implement trusted Host submission/review against actual storage evidence and role boundaries. Add needs-changes/rejection/status explanations and narrowly privileged operator actions with immutable audit evidence. Protect public profile projection, private verification media and payout information separately. Decide operator authentication/roles before exposing the review console.

Tests: new/returning identity, duplicate linking, revocation, recovery, session replacement, profile validation, denied/missing uploads, invalid media ownership, fabricated evidence, repeated submission, stale review, self-approval denial, legacy-role approval and suspension. Approval must not silently grant Consumer entitlements or allow arbitrary rate/balance edits.

Exit: a new synthetic Consumer can complete onboarding, apply, receive a reviewed decision, become an approved Host and use the existing Host shell; denied/pending users retain the correct permissions. Risk: trusting client capture paths or an operator's broad Firestore access as a substitute for a real approval workflow.

## M3 — Discovery, messaging, safety and account lifecycle

Preserve `HomeScreen`, `MatchScreen`, profile routes and current messaging/access models. Correct foreground presence refresh and stale badge behavior separately from Host availability. Add bounded paging for discovery, messages and history; test blocked/hidden/suspended exclusions and eligible candidates beyond initial 60/40-record batches. Improve Host profile language, approved media and rate/availability explanations without inventing trust claims.

Define durable draft/retry/reconnect behavior and message status semantics. Implement messaging notifications and safe deep-link revalidation; missed push must recover through authoritative history. D07 governs any mutual-chat gate or paid-message change. Resolve no-reply refund timing with an idempotent scheduled/event recovery mechanism if the product promises automatic timely refunds. Do not silently change its deadline or eligibility.

Complete report queues, sanctions/reinstatement, support, privacy/session controls and tracked account deletion with retained-record explanations. Enforce safety decisions consistently in backend calls, gifts, discovery and messages. Validate request schemas/rate protection and an appropriate attestation strategy while retaining safe emulator support.

Tests: foreground presence beyond expiry, abrupt disconnect, stale listeners after account switch, multi-page history, duplicate/out-of-order send, offline reconnect, revoked notification access, muted/blocked notification behavior, reports with invalid payloads, suspended account access, deletion retries and retention jobs. Test no-reply refunds while both users remain inactive and duplicate reconciliation events arrive.

Exit: Consumer C02–C04/C08 and Host safety experiences have end-to-end evidence; staff can resolve a synthetic report and enforce its outcome. Risk: apparently correct UI with another backend entry point still permitting contact or spending. Do not advertise end-to-end encryption or read/delivery guarantees not implemented.

## M4 — Funded wallet, reversals, gifts and reconciliation

Require D02–D04/D06 before introducing money. Select the purchase pathway after a fresh applicable platform/provider-policy review; this planning task makes no claim about payment-channel eligibility in any region. Populate a versioned catalog, verify sandbox purchases on the server, bind provider transaction IDs to accounts, handle pending/duplicate/out-of-order events, interrupted fulfillment and refunds. Do not select a provider just because a dormant Paystack wrapper or research string exists.

Correct T07 with approved transactional behavior for untouched, partly spent, spent and disputed credits. Preserve historical entries and add linked corrections; define resulting Host/platform exposure. Backward compatibility and reconciliation are prerequisites for any Credits/coins-to-diamonds presentation or data migration. Preserve existing call/gift allocation rules unless a separately approved versioned policy changes them.

Complete gift confirmation/delivery/history using the existing service and purchased-credit eligibility. Improve wallet labels, non-spendable adjustment handling, paginated receipts, pending state and support references. Provide finance investigation and reconciliation queues before enabling checkout. Add quote/policy version consistency and any approved cap/hold design without creating competing balance authorities.

Tests: provider signature/auth rejection, token replay and account rebinding, pending→completed→refunded, lost response after commit, concurrent call/gift spend, depleted balance, first paid increment and existing interval boundaries, mid-call rate/config change, repeated gift sends, delayed delivery recovery, refund after spend, duplicate corrective events and restored-job replay. Use synthetic provider sandbox data only.

Exit: sandbox purchase → credit → call/gift debit → Host/platform allocation → receipt → refund/dispute/reconciliation is traceable with zero unexplained drift. No real payment activation until safety and operations gates are ready. Risk: the research's continuous per-second formula or a wallet label change accidentally changes charging/provenance.

## M5 — Earnings approval and withdrawals

Require D04–D06/D08 and trusted funding from M4. Implement the proposed pending/eligible/available/reserved/processing/paid lifecycle, verified payout destinations, review reasons and failure/release/reversal paths. Reuse immutable call/gift sources; do not equate current `pendingCreditsEquivalent` with cash.

A reviewer-mediated payout can be part of R1, but it still needs a trusted reservation, auditable approval, idempotent transfer reference, provider confirmation and reconciliation. Manual database balance edits are not an acceptable shortcut. Unknown transfer outcomes must be investigated/reconciled before retry; protect against duplicate payout and simultaneous withdrawal requests. Define fraud holds and chargeback exposure before approving cash release.

Tests: unapproved/ineligible rewards, currency/rounding boundaries under approved rules, partial availability, duplicate/concurrent requests, revoked destination, rejected approval, reviewer privilege separation, failed transfer, timeout followed by late success, repeated webhook, provider reversal and adjustment audit trails. Exercise role-denied operations with real rules/authorization boundaries in staging, not only UI tests.

Exit: a synthetic Host can earn eligible rewards, obtain reviewed availability, request withdrawal and observe reconciled sandbox paid or failed status; finance and support see only authorized data. Risk: treating an accepted payout API request as final settlement. Complete R1 cannot omit this workflow merely because Craft Anything deferred payouts.

## M6 — Original experience and release qualification

Design incremental improvements from the master specification: portrait clarity, trustworthy availability, visible call terms, readable financial histories and practical Host/Admin states. Reuse routes/components; design review does not imply replacing all 47 screens. Validate low-balance, pending, blocked, declined, empty, offline and permission-denied states before decorative animation.

Design work may run alongside earlier milestones using approved contracts. Integrate only completed flows. Preserve rewards/VIP/levels/story playback; verify or gate exposed portions without deleting them. Do not advertise purchases, publishing, referral rewards or withdrawal actions before their backend gates pass.

Release qualification includes TalkBack/large text/contrast/touch targets/reduced motion, Android device/network matrix, camera/audio focus/route behavior, release signing, supported build/runtime verification, privacy-safe observability, backup restoration and rollback rehearsals. Keep a scoped decision on Expo recommended patches and Kotlin/Gradle support risks; test upgrades separately rather than bundling them with product changes. Run backend validation against the chosen deployment runtime, not just the current workstation runtime.

Exit: all C/H/A requirements have an owner, evidence and truthful UI state; no critical security/safety/financial issue remains open. Proposed service targets require defined denominators, network/device cohort, observation window and sample size. Craft's 99.5% crash-free and 98% eligible answered-call connection figures are candidate targets only, not achieved results or automatic launch criteria.

## M7 — Controlled paid release

Release only after explicit launch authorization in a future task. Start with a bounded cohort and approved spend/payout exposure, staffed moderation/support and clear incident ownership. Stage activation of approved payment/call/gift/payout capabilities using reviewed flags; flags must not circumvent authorization or reset balances.

Monitor call attempts/answers/connections and end reasons, renewal failures, message recovery/latency, purchase verification age, pending refunds/payouts, ledger discrepancies, report backlog and crashes without logging messages, secrets or purchase tokens. Define rollback/kill-switch actions that stop new paid activity while preserving existing obligations and settlement evidence. Investigate discrepancies before increasing exposure.

R1 acceptance: Consumer onboarding → diamond purchase → Host discovery/message/call/gift → comprehensible receipt; Host application → approval → availability → eligible reward → reviewed withdrawal; Administrator approval → moderation → financial/payout reconciliation → audited incident handling. All three journeys must be complete. A free internal test or pending-only earnings screen is not a complete paid release.

## M8 — Deferred expansion

Prioritise from observed demand: richer profile/discovery options, attachments and publishing, translation, voice-only/background calling, rewards/VIP refinement, referral systems and rankings. Group/game rooms, AI/prerecorded experiences and new payment channels require separate product, trust, moderation and cost cases. Existing code for a deferred feature is preserved; enabled surface area still carries security/quality obligations.

## Verification discipline and production risks

| Risk / audit link | Required mitigation and evidence |
|---|---|
| T15: test routing reaches unintended cloud services | M1 negative configuration tests and project/credential isolation; never rely on `__DEV__` or `EXPO_NO_DOTENV` alone |
| T05/T06/T08 historical fixes; cloud/index/RTC unverified | Preserve regressions; verify actual native renewal and staging queries rather than reimplement fixed code |
| T01/T07/T09/T11: money collection, reversal, billing evidence and policy | M2 decisions and M4 adversarial financial reconciliation; provider confirmation distinct from client-reported usage |
| T02/T03/T10: approval, eligible earnings and payouts | Trusted M2/M5 operations, scoped roles, evidence review and auditable state transitions |
| T12/T18/T21: abuse, lifecycle and coarse privileges | M3 schemas/limits/sanctions and M5 role separation; client denial and backend authorization tests |
| T13/T16/T17/T23: stale presence, unreadable/truncated history, refund timing | M3/M4 targeted regressions and device/offline/time-based acceptance cases |
| T14/T22: signing, runtime/build/test assurance | M6 release artifact, device matrix, CI/runtime checks; separate mock, emulator, cloud and device evidence |

For every milestone: inspect affected source, keep focused diffs, add tests for corrected defects, run relevant tests serially where this machine requires it, and broaden validation only as justified. A documentation-only task does not require a new full suite run; the baseline results above are historical recorded results. Keep a completion ledger with requirement ID, source/change, test environment, expected/actual outcome, artifact and unresolved risk. Do not mark blocked external verification as complete.

## Planning-task completion

This consolidation adds only the three requested Markdown deliverables. It does not implement M1–M8, alter existing screens or financial rules, create accounts, seed credits, deploy services or verify new device behavior. The recommended next implementation assignment is M1, with the D01–D08 decision register developed alongside it.
