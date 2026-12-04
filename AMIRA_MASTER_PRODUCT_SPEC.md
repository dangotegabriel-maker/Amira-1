# Amira master product specification

Prepared 23 November 2026. Planning baseline, not implementation or approval of new financial rules. Companion documents: [research comparison](AMIRA_CRAFT_RESEARCH_COMPARISON.md) and [development roadmap](AMIRA_FINAL_DEVELOPMENT_ROADMAP.md).

## 1. Product and authority

Amira is an original premium social and video-calling platform. Consumers purchase diamonds for calls, gifts and eligible interactions with approved Hosts. Hosts receive eligible rewards; approved rewards can eventually become withdrawable earnings. Administrators manage approval, financial operations, withdrawals, moderation and safety. This model is confirmed by the owner and takes precedence over the research's generic social-app choices.

Preserve the existing React Native/Expo, React Navigation, Firebase and Agora foundation. Improve the working application in small, testable increments. Do not rebuild it in Kotlin, Flutter or PostgreSQL merely because the research describes those options. This specification does not authorize deployment, data migration, commercial rate changes or screen replacement.

Evidence order: confirmed owner decisions → current source and recorded checks → latest build/reliability reports → older audit → research proposals. In a contradiction, examine the source and verification scope rather than assuming the oldest report is still current.

| Label | Meaning |
|---|---|
| Verified locally | A named automated check or build passed; not evidence of live services or a completed user journey. |
| Implemented, unverified end to end | Active source exists, but device/cloud behavior has not been demonstrated. |
| Partial / missing / placeholder | Required workflow pieces are absent, deliberately unavailable or incomplete. |
| Proposed | A future product requirement in this specification; not implemented or commercially approved. |
| Decision required | Owner/operations/finance/security must choose policy before dependent implementation. |

## 2. Baseline and corrections to older reports

The historical inventory identifies 47 screen files and 20 reusable components, including dormant and unavailable surfaces. The latest recorded milestone is **94 passing suites, 1,082 passing tests, 296 JavaScript files passing syntax checks, and an ARM64 debug APK that built successfully**. These results come from `AMIRA_BUILD_READINESS_UPDATE.md`; they were not rerun for this planning task.

Quick Match now uses canonical approved-Host detection, including legacy `role:'consumer'` records (`functions/src/accountRole.js`, `quickMatchDomain.js`, `quickMatchService.js`). Incoming-call and candidate indexes are present; the latest milestone also added the `requests` Host-offer collection-group index. Token renewal is implemented and covered by regression tests (`src/services/rtcTokenRenewal.js`, `rtcService.js`). Therefore old T05/T06/T08 findings are resolved in source within those scopes, not outstanding requests to rebuild them. Index deployment, real-device renewal and live integration remain unverified.

The build required dependency access and an opt-in Windows CMake path/concurrency helper. It is ARM64/debug, not a verified release build or a safely isolated test-environment artifact. The online Expo compatibility check still recommends package updates; the successful build does not erase the documented Kotlin support-envelope caveat.

| Product area | Existing implementation | Remaining release gap |
|---|---|---|
| Accounts/onboarding | Firebase login, profile setup, role routing, session guards | Supported production registration/recovery configuration, trusted eligibility, deletion/session controls. Phone/OTP is unavailable. |
| Discovery/Host profiles | Approved-Host discovery, filters, follows/likes/hide, public projections, profile/call entry | Pagination, freshness, visibility/suspension enforcement, media validation and clearer availability/rate presentation. |
| Matching | Recommendations, timed Quick Match offers/reservations, sponsored invitations | Device verification, deployed indexes, fairness/candidate limits, explicit product terms. |
| Messaging | Transactional text, inbox, access entitlements, unread state, social cleanup | Older-history pagination, durable retry/delivery semantics, notification recovery, no-reply refund timing. Attachments/voice notes missing. |
| Video calls | Signaling, locks, scoped tokens, renewal, Agora transport, reconnect/payment state, history/reviews | Two-device proof, billing-evidence trust model, price agreement/versioning, permissions/audio controls and failure observability. |
| Wallet/recharge | Server-owned wallet and provenance ledger, history, recharge boundary | Empty product catalog, unavailable verification/checkout, no complete provider notification/reconciliation workflow, reversal defect. |
| Gifts | Configured catalog, idempotent purchased-credit spending, Host/platform records and delivery record | Verified purchase funding, end-to-end delivery, useful history, finalized economics and reversals. |
| Host earnings | Pending internal credit equivalents | Eligibility approval, monetary conversion, available/reserved balances, verified payout details and withdrawal lifecycle. |
| Safety/admin | Block/report submission, private/public boundaries, broad admin claim | Staff console, case resolution, sanctions across entry points, least privilege, audited operations and support. |

Sources: `AMIRA_FEATURE_INVENTORY.md`, `AMIRA_TECHNICAL_ISSUES.md`, latest readiness update; current source checks are mapped in the comparison document. None of the above asserts successful real purchases, cash payouts or real-device calls.

## 3. First complete release: proposed R1 boundary

R1 means a controlled **paid Android release with complete Consumer, Host and Administrator workflows**, not just a free prototype or an APK. An earlier internal synthetic-credit pilot is an engineering gate, not R1. Recommended initial audience: adults, one deliberately selected operating region/currency and supported language set, with staffed support/moderation. Audience, jurisdictions and commercial terms remain decisions D01–D08 below.

### Consumer experience

| ID | Required R1 experience | Acceptance requirement |
|---|---|---|
| C01 | Register/sign in using one fully supported method, recover access, complete minimal profile, consent to terms and privacy choices | No duplicate identity on retry; account switching cannot display another user's state; revoked sessions fail. Dev quick-account creation is not production registration. |
| C02 | Discover approved Hosts, filter, open a trustworthy profile, follow/hide/block and use Quick Match | Blocked/suspended/ineligible accounts cannot reappear through another entry point. Pagination reaches eligible later records. Availability distinguishes online, busy, offline and stale/unknown presence. |
| C03 | Read Host bio, language/interests, approved media, published rate and what a verification badge means | Exact birth date, verification captures and payout details never enter public projections. A badge describes the checks actually completed. |
| C04 | Exchange text/emoji, inspect history and access terms, mute/report/block, recover after reconnect | Retry IDs do not create duplicate paid sends; history paging has no gaps/duplicates. Delivered/read indicators appear only when supported by evidence and privacy settings. |
| C05 | Start/accept/decline/end foreground video calls with clear charge terms, mute and camera switching, connection state and summary | Denied permissions, busy, no answer, cancellation, token refresh and reconnect have verified outcomes. Never-connected calls debit zero; first paid increment and interval boundaries follow the approved, versioned policy. |
| C06 | Purchase diamonds, see pending/verified/failed results, spend on calls/gifts, view intelligible receipts and seek support | Credit only verified completed purchases; duplicate/out-of-order events cannot double-credit. Do not show pending money as spendable. No automatic purchase/top-up. |
| C07 | Select a gift with recipient, quantity/price and confirmation; see delivered/history status | Debit and durable gift record commit together; retry cannot spend twice. Bonus/legacy eligibility must match approved policy, not inferred UI wording. |
| C08 | Manage privacy, block list, notification preferences, account deletion and support requests | Report receipt and appropriate outcome visibility; tracked deletion and disclosed retention; working support channel, not an unavailable button. |

Retain Consumer Home / Match / Messages / Profile navigation initially. Improve existing routes rather than adopting the research's proposed tab layout. For R1, messaging notifications and safe deep links are proposed requirements; foreground-only incoming video calling can remain the explicit supported scope. A message notification must never imply that closed-app calls can ring. Background/closed-app call reception is deferred unless separately approved and verified.

### Host experience

| ID | Required R1 experience | Acceptance requirement |
|---|---|---|
| H01 | Apply, upload public/private evidence, view submitted/needs-changes/approved/rejected status and reasons | Trusted submission validates eligibility and evidence existence/ownership. Client captures alone are not verified liveness or identity. Pending applicants retain Consumer privileges. |
| H02 | Manage approved profile and explicit availability; receive direct and Quick Match calls | Approval is authoritative even for legacy role text; concurrent calls cannot bypass locks; removal/suspension revokes eligibility across all entry points. |
| H03 | Communicate with Consumers, handle offers, report/block abuse and review activity | Consent and safety controls are as accessible to Hosts as to Consumers. No claim of mutual-chat consent until policy and enforcement actually provide it. |
| H04 | See attributable call/gift rewards, pending review, approved availability and adjustments | Every reward traces to an eligible event and policy version. Internal credit equivalents are not labelled cash or withdrawable money. |
| H05 | Verify payout destination, request withdrawal, track review/processing/paid/failed status and receive a receipt | Reserve available earnings atomically; repeat/concurrent requests cannot pay twice. Provider confirmation and reconciliation determine final payout state. |

Retain Host Connect / Messages / Activity / Profile navigation. Earnings and withdrawals belong to the Host account flow, with an explicit distinction between pending rewards and money available to request. No Consumer-to-Host cash transfer or diamond cash-out is implied by this model.

### Administrator experience

Propose a separate restricted operator surface backed by the existing Firebase boundary; its frontend technology is a future implementation choice, not a reason to replace the mobile app. An `admin` claim or manual database edit is not an administrative product.

| ID | Required R1 operation | Controls and acceptance |
|---|---|---|
| A01 | Review applications/evidence; approve, reject or request changes; suspend Host eligibility | Strong operator authentication, narrow review privileges, reason, actor, timestamp and before/after state. No approval through a general profile edit. |
| A02 | Resolve reports; inspect permitted evidence; sanction, reinstate and record appeal/review | Enforce actions across discovery, messaging, calls, gifts and account access. Separate safety cases from financial access. Staff response and escalation procedures must exist. |
| A03 | Investigate purchases, refunds, wallet discrepancies and call/gift receipts | Read-only financial investigation by default; adjustments through trusted idempotent operations with immutable audit records. No arbitrary balance textbox. |
| A04 | Manage approved catalogs, rates and commission policies | Versioned/effective-dated configuration, validation, preview and controlled activation. Active-event economics remain explainable; permissions and approval policy agreed before enabling edits. |
| A05 | Approve reward eligibility and withdrawals; track transfers, failures and reconciliation | Separate reviewer/finance/support permissions; dual control proposed for sensitive payouts/adjustments. Unknown provider outcomes stay pending rather than being retried as new transfers. |
| A06 | Operate service health, incident controls, support and audit exports | Paid-feature kill switches, reconciliation exceptions, redacted logs, backup/restore and rollback evidence. Operators cannot silently rewrite financial history. |

## 4. Financial specification boundaries

The consumer-facing product term is **diamonds**. Existing code uses Credits/coins, `creditWallets`, `creditTransactions`, `users.wallet.creditBalance` and pending credit-equivalent earnings. Preserve these fields. A preferred approach is a presentation-label mapping only if its unit equivalence is explicitly approved and reconciled. Otherwise design a versioned migration with backfill, old-client compatibility, reconciliation and rollback before any conversion. No mapping or conversion rate is approved by this document.

Current call accounting uses versioned 10-second increments and cumulative integer differences; paid-mode start/partial intervals are not interchangeable with the research's continuous per-second formula. `functions/src/callDomain.js` and `callRecovery.js` remain the reference for current behavior. Current reconnect grace is 10 seconds, not the research's proposed 20 seconds. Existing development commission defaults and gift settings are implementation facts, not adopted commercial terms.

Proposed release invariants:

- Purchases, wallet spending, Host liabilities and real-money settlements use explicit units and separate records. A purchase provider receipt is not itself proof of a Host payable.
- Server authority, idempotency and transactions remain mandatory. UI receipts reflect committed or explicitly pending state.
- Quotes/disclosures must agree with server pricing, and rates/commissions applied to each event must be reconstructable. Whether to add spending holds/caps is D03; do not introduce a second source of balance truth before designing compatibility.
- Correct recharge reversal before enabling real purchase collection. T07 currently changes provenance without reducing spendable total. Unspent, partly spent, fully spent and disputed funds need distinct approved treatments; never silently overwrite balances or prior settlements.
- Proposed Host lifecycle: pending reward → eligible/approved → available → reserved for withdrawal → processing → paid; rejection, failed transfer, released reservation and reversed/adjusted outcomes require explicit transitions and audit evidence. These are target states, not existing collections or approved conversion rules.
- Reconciliation compares Consumer debit with Host allocation and platform allocation in the same unit. VIP subsidies, bonuses, refunds, fees and real-money provider settlements require separate explanations, not a forced equality between unlike units. Every unresolved difference blocks paid release.
- Calls funded by synthetic bonus credits prove neither purchased-credit gift eligibility nor payout eligibility. Gift sandbox tests need a verified sandbox purchase path or a separately reviewed isolated provenance fixture; no production-accessible grant endpoint.

## 5. Decisions that block implementation or launch

| ID | Decision required | Responsible participants | Blocks |
|---|---|---|---|
| D01 | Audience/age evidence, countries, languages, launch channel, operating/support coverage and applicable requirements | Owner, operations, qualified policy/legal review | Production onboarding, payments and public launch |
| D02 | Diamond-to-existing-unit mapping, monetary currencies, catalog, bonus eligibility and legacy balances | Owner, finance, backend | Purchase UI, receipts, any naming/data migration |
| D03 | Call rate agreement, free preview/automatic continuation disclosure, increment boundaries, caps/holds, failure refunds and independent usage evidence | Owner, finance, RTC/backend | Paid-call release and dispute handling |
| D04 | Call/gift reward eligibility, commissions, policy effective times, settlement delay and fraud holds | Owner, finance, operations | Eligible earnings and payout calculation |
| D05 | Cash conversion, payout methods, verification, thresholds/fees, approvals and failed/unknown/reversed transfer handling | Owner, finance, operations | Withdrawal implementation and complete R1 |
| D06 | Purchase provider/store pathway, refund/chargeback treatment including spent credits and downstream Host exposure | Owner, finance, backend; current platform-policy review | Purchase activation and payout risk controls |
| D07 | Mutual versus existing entitlement-based chat access, no-reply refund guarantee, visibility/presence, messaging privacy, retention and deletion | Owner, safety, privacy/backend | Messaging changes and public privacy promises |
| D08 | Administrator role separation, sensitive-action approvals, moderation/appeal policy and response coverage | Owner, operations, security | Admin release, sanctions and financial operations |

These are not requests to re-decide the paid Consumer/Host business model. Record outcomes as versioned decisions. Do not substitute Cherry strings, research examples or development defaults for approvals.

## 6. Architecture to preserve and extend

Keep React Native/Expo screens and React Navigation; reuse services, session ownership and public identity projections. Firebase Auth remains the identity boundary; do not implement the blueprint's custom password hashing/session server alongside it. Cloud Functions and Firestore remain business authority and transactional storage; Storage remains the media boundary; Agora remains behind the current RTC service.

Extend the existing domain modules rather than copying proposed SQL tables or `/v1` endpoints. Introduce schema validation, pagination, scoped operator operations, idempotent jobs and event recovery where needed. For example, a durable notification/outbox record could be added to a Firestore transaction and delivered by an idempotent worker; that is a proposal to close delivery gaps, not evidence an outbox exists now. Redis, a new WebSocket gateway, Room and a new database are not prerequisites. Reconsider infrastructure only after measured cost, contention, query limits or operational needs demonstrate a gap.

Preserve private `users` documents and backend public projections. Define moderation/retention for profile media and private verification evidence separately. Keep purchase secrets, RTC certificates and provider tokens out of client bundles/logs. Establish isolated development/staging/production routing, meaningful rules tests, narrow administrator capabilities, request limits and attestation strategy before paid launch.

## 7. Original premium Amira direction — proposed, not designed yet

Use a calm portrait-led presentation that makes people, availability and transaction clarity the hierarchy. Retain the existing information architecture during reliability work. Later validate original wireframes with both Consumers and Hosts before changing screen code.

- Palette study: warm ivory surfaces, deep ink text, muted plum for primary actions and a restrained gold accent for earned status. Colors are provisional design choices, not measured accessible combinations; validate contrast before adoption. Avoid a blanket pink/red treatment or copied Cherry assets/layouts.
- Typography: a readable licensed or platform-native sans serif; consistent heading/body/amount hierarchy, large text support, generous spacing and labelled controls. Use a spacing scale and reusable cards/buttons rather than one-off screen styles.
- Discovery: clear portrait, name, language/interests, explicit availability and rate; subtle shared-interest explanations. No invented popularity, fake online state or unverified trust badge. Keep filters and no-results recovery visible.
- Host profile: distinct sections for introduction, verified facts, approved media, interaction terms and safety. A consistent primary call action and secondary message action; explain unavailable/busy states.
- Calling: media takes priority on a dark canvas; stable accessible controls; cost/phase/reconnection state stays legible. Propose explicit camera-off and audio-route controls after native behavior is validated. No full-screen gift promotions obscuring consent or hang-up.
- Wallet/gifts: receipt-like financial clarity, explicit recipient and amount, pending versus completed states, restrained optional animation. Respect reduced motion; no urgency or artificial scarcity to pressure spending.
- Host earnings: separate pending rewards, approved available money and withdrawals. Admin screens prioritize queues, filters, evidence, exceptions and audit history rather than decorative dashboards.

All important screens need loading, empty, offline, error, retry, permission-denied and accessibility states. Test TalkBack, large text, touch targets, contrast, keyboard behavior and reduced motion. These requirements do not claim the existing UI is already compliant.

## 8. Preserved but outside core R1 expansion

Keep existing rewards, levels, VIP foundations, visitors, story playback and sponsored-invitation work. Do not delete or rebuild them. Each exposed feature must be verified or truthfully gated; dependent promotions cannot bypass the core financial/safety rules. Defer new story publishing/Moments, leaderboards, referrals, coupons, unlocked-media expansion, attachments, translation, voice-only calls, background call reception, group/game rooms and AI/prerecorded experiences. Expand only after demand, policy, costs and moderation capacity justify it. Voice calling is not inferred merely from microphone support.

## 9. R1 release definition

R1 requires all C01–C08, H01–H05 and A01–A06 journeys, approved D01–D08 decisions, sandbox purchase/refund/payout evidence, two-device call/renewal/reconciliation evidence, enforceable safety/account lifecycle, supported release signing, rollback and staffed operations. A withdrawal preference field, pending-equivalent balance, report form, debug APK or passing Jest suite cannot substitute for these gates. No calendar launch date is asserted.
