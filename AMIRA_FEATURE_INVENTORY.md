# Amira feature inventory

Date: 21 November 2026 (UTC). Source: current working tree, including existing uncommitted changes. No live services or devices were exercised. Status definitions and check results are in [AMIRA_PROJECT_AUDIT.md](AMIRA_PROJECT_AUDIT.md).

“Implemented and verified” below applies only to the named locally tested behavior. Active screen/service integrations are generally “Implemented but unverified” even when individual tests pass.

## Business capability inventory

| Capability | Classification | Existing implementation and boundary |
|---|---|---|
| Numeric Account ID/password login | Implemented but unverified | `src/services/firebaseService.js::loginWithAccount`, `LoginScreen.js`; Firebase email/password login using account alias, profile ID check. No live login attempted. |
| Google registration/login and account linking | Partially implemented | Token exchange/profile creation/linking exist in `firebaseService.js`, OAuth UI in `LoginScreen.js`; local Google client settings absent. |
| Development quick account creation | Implemented but unverified | `createQuickAccount` in `firebaseService.js`, dev-gated `LoginScreen.js`; creates real accounts in selected environment, not a local mock. Generates a short random password and shows it once. Not executed. |
| Phone authentication/OTP | Placeholder or mock | `PhoneLoginScreen.js`, `OTPScreen.js`, `authService.loginWithPhone/verifyOTP`; explicitly unavailable. |
| Profile setup and routing | Implemented but unverified | `userModel.js`, onboarding screens and `RootNavigator.js`; name, adult birthday, gender and country. Photos/interests/location are not active mandatory setup steps. |
| Profile validation helper behavior | Implemented and verified | `src/models/__tests__/userModel.test.js`, username tests and navigation tests passed; this is local validation, not server age/identity verification. |
| Authentication bootstrap/session guards | Implemented and verified | Covered by `userSessionIsolation.test.js`, `sessionListeners.test.js`, `screenSessionLifecycle.test.js`; late callbacks, errors and session replacement tested with mocks. Actual persistence/login remains unverified. |
| Own profile view/edit | Partially implemented | `MyProfileScreen.js`, `EditProfileScreen.js`, Firebase profile writes. Name/bio editing present; photo upload requires disabled-by-default media flag. |
| Public account identity / Amira ID | Implemented but unverified | `amiraIdentityService.js`, `publicIdentityService.js`, backend `amiraIdentity.js`, `publicIdentity.js`; server registry and safe projections. Domain tests pass. |
| Consumer approved-Host discovery | Implemented but unverified | Active `HomeScreen.js` → `discoveryService.js` → backend `hostDiscovery.js`; For You/New/Following, approved Hosts, block/hide exclusions. Bounded candidate set. |
| Discovery filters/basic ranking | Implemented and verified | Local helper behavior covered by `discoveryFilters.test.js`, `discoveryService.test.js`, UI filter tests. No claim of ML/AI matchmaking. |
| Match recommendation screen | Implemented but unverified | `MatchScreen.js`, `discoveryService.getBestMatch`; local scoring/filtering of server candidates, skip/profile/chat/call actions. |
| Quick Match lifecycle | Partially implemented | `quickMatchService.js`, `QuickMatchListener.js`, offer card and backend matching/entitlement reservation exist; real call path unverified. Role inconsistency is Broken (T06). |
| Sponsored Host call invitations | Implemented but unverified | `sponsoredInviteService.js`, `SponsoredCallInviteBanner.js`, backend service/domain; accept/decline, bounded invitation lifetime and call integration. |
| Following, mutual friendship, likes, hide | Implemented but unverified | `followService.js`, `hostProfileService.js`, `hostDiscovery.js`, `socialMessaging.js`; real rules/functions and transactional relationship work. |
| Text messaging/inbox/unread state | Implemented but unverified | `MessageHomeScreen.js`, `ChatDetailScreen.js`, `messagingService.js`, `socialMessaging.js`; server text creation and realtime reads; latest 250 messages only. |
| Chat Pass and paid conversation access | Partially implemented | `chatPassService.js`, `messageEntitlements.js`, `socialMessaging.js`; friends/free passes/24-hour windows, configurable paid unlock and no-reply refund. Actual paid operation/configuration unverified; refund sweep missing. |
| Photo messages and voice notes | Missing | Current `sendText` backend only accepts text; `vipService.js` has photo authorization groundwork but no complete photo-send/storage/render flow. No voice-note send flow. |
| Message translation | Placeholder or mock | `translationService.js` deliberately throws unavailable. |
| Blocking/report submission | Implemented but unverified | Active `blockService.js`, `reportService.js`, `ReportUserModal.js`, server social cleanup and rules. Legacy mock is not the active boundary. |
| Moderation review/sanctions/appeals | Missing | No admin UI or complete case/enforcement workflow; report persistence alone is not moderation operations. |
| Host application draft/submission | Partially implemented | `HostApplicationScreen.js`, `hostApplicationService.js`, `mediaService.js`, rules; media and trusted review/validation gaps remain. |
| Private verification captures | Partially implemented | Five guided capture slots, private paths and edit locking in Storage/rules; not independent liveness/KYC, and uploads locally disabled. |
| Host approval authorization | Implemented but unverified | Approval flag/rates protected by rules; canonical role helpers and backend checks. Actual approval administration Missing. |
| Host availability / busy locking | Implemented but unverified | `HostDashboardScreen.js`, `hostConnectService.js`, backend `hostConnect.js` and call locks. Authoritative toggle implementation; no live concurrency check here. |
| Host Consumer discovery/activity/visitors | Implemented but unverified | Host Connect/Activity/Visitors screens and backend safe projections, follower/profile-view feeds. Bounded queries. |
| Video call signaling/token issuance | Implemented but unverified | `callService.js`, `IncomingCallListener.js`, backend callables. Participant authorization and locks tested locally; deployed index/token setup unknown. |
| Two-party native video/audio | Partially implemented | `rtcService.js`, `RtcVideoView.js`, `VideoCallScreen.js`; Agora transport code present, mocked in tests. No two-device proof; renewal absent. |
| Voice-only calling | Missing | No dedicated flow/provider mode despite dormant feature flag. |
| Background/closed-app ringing | Missing | Foreground listeners exist; no completed push/native incoming-call stack found. |
| Call billing/reconnect domain behavior | Implemented and verified | `callPaymentLifecycle.test.js`, `callBackend.test.js`, `callPreflight.test.js`, client billing tests pass locally; mock/pure coverage, not actual billed media. |
| Paid call settlement integration | Implemented but unverified | `callRecovery.js`, `connectionAccounting.js`, `index.js`; 10-second increments, reconciliation, wallet/Host/platform accounting. |
| Call summary/history/review | Implemented but unverified | `CallSummaryScreen.js`, `callHistoryService.js`, `callReviewService.js`, backend history/reviews/reputation. |
| Consumer spendable wallet | Implemented but unverified | `WalletScreen.js`, `creditWalletService.js`, `creditService.js`; purchased/bonus/legacy provenance and compatibility total. |
| Diamond purchase/recharge | Partially implemented | Credit ledger/verification foundation exists; empty catalog, unavailable provider and checkout. Confirmed diamond terminology not yet consistently implemented. |
| Payment webhooks/reconciliation | Missing | No provider webhook/complete cash reconciliation operation in backend exports. Verification injection alone is not a payment integration. |
| Gift catalog/send/accounting | Partially implemented | `GiftTray.js`, `giftService.js`, backend service/domain; config-dependent, purchased-only, idempotent transaction/message/earnings writes. Purchase funding path absent. |
| Live-call gifts | Partially implemented | Same gift transaction with call participant/status validation, call UI integration; real media/gift sequence not exercised. |
| Gift history/top-gifter ranking | Placeholder or mock | `GiftLedgerScreen.js`, `LeaderboardScreen.js`, `GiftingLeaderboard.js` show unavailable states. Public Host gift aggregates are separate implemented server logic. |
| Commission allocation arithmetic | Implemented and verified | Backend `economyDomain.test.js`, `giftDomain.test.js`, call payment tests passed; development/configurable values, not approved business policy. |
| Pending Host accounting display | Implemented but unverified | `HostEarningsScreen.js`, `hostEarningsService.js`, server Host/platform aggregate records; internal credit equivalents only. |
| Eligible/released/withdrawable Host earnings | Missing | No approved cash conversion/release operation; records explicitly not payout-eligible. |
| Withdrawal request/approval/transfer/history | Missing | No flow; a legacy storage-key string is not a feature. |
| Recharge refund/chargeback handling | Partially implemented | Domain reversal changes purchase provenance but leaves spendable balance; no provider-driven clawback flow. |
| Daily check-in/tasks/reward entitlements | Implemented but unverified | `RewardsScreen.js`, reward services/domain/evidence/claims; server UTC, idempotent grants, separate from purchased balance. Config-dependent. |
| Consumer levels/milestones | Implemented but unverified | `MyLevelScreen.js`, `levelService.js`, `consumerLevels.js`, `levelDomain.js`; verified-purchase basis and milestone logic. Purchase pipeline unavailable. |
| VIP status/entitlement foundations | Partially implemented | `VIPStoreScreen.js`, `VipInfoScreen.js`, `vipService.js`, backend VIP services; fixed-duration membership, visitor/content checks. No usable checkout or complete protected-content publishing. |
| Who Viewed Me / Host visitors | Implemented but unverified | `WhoViewedMeScreen.js`, Host activity/visitors and backend profile views; Consumer identity reveal depends on trusted VIP state. |
| Story playback | Implemented but unverified | `StoryViewerScreen.js`, server public-story expiry projection; image/video playback code and lifecycle tests. |
| Story publishing | Missing | Host Dashboard Add Story is disabled; no complete publishing pipeline. |
| Moments feed | Placeholder or mock | `MomentsScreen.js` is an unavailable screen. Public profile media projection does not make a complete feed. |
| Referral / Invite & Earn | Placeholder or mock | `InviteEarnScreen.js` unavailable; profile counters/storage fields are not referral attribution/fulfillment. |
| Nudges / free-now notifications | Placeholder or mock | `NudgeInbox.js` sample records, dormant local EventEmitter socket, `FreeNowBanner.js` returns null. |
| Presence/online badges | Broken | Actual Firestore writes/reads exist, but freshness expires without foreground heartbeat; T13. Not the same as manual Host call availability. |
| Settings/logout/block list | Partially implemented | Actual sign-out cleanup/block list; phone/password editing disabled, account deletion/reset missing. |
| Help/support | Placeholder or mock | `HelpSupportScreen.js` disabled FAQ/live-support/privacy-guide entries. |
| Admin user/Host/payment/commission/moderation operations | Missing | Admin rule claim exists; no administrative application or operational workflows. |

## Navigation and complete screen inventory

Evidence: `src/navigation/RootNavigator.js`, `src/navigation/MainTabNavigator.js`, `src/navigation/routeSafety.js`, and `App.js`. Stack registration does not mean a button reaches every route, nor that an integration works. Tables enumerate all 47 `*Screen.js` files.

### Onboarding — files under `src/screens/onboarding/`

| Screen file | Route/reachability | Classification | Behavior |
|---|---|---|---|
| `SplashScreen.js` | Rendered by App during bootstrap; no stack route | Implemented but unverified | Startup branding/loading. |
| `LoginScreen.js` | `Login`, signed-out initial route | Partially implemented | Numeric account + Google; dev quick creation, config gaps above. |
| `PhoneLoginScreen.js` | `PhoneLogin`, signed-out stack; not offered by current Login UI | Placeholder or mock | Phone unavailable notice. |
| `OTPScreen.js` | `OTP`, signed-out stack | Placeholder or mock | OTP unavailable notice. |
| `NameSetupScreen.js` | `NameSetup`, dynamic required-profile route | Implemented but unverified | Validated name/profile save. |
| `BirthdaySetupScreen.js` | `BirthdaySetup`, dynamic required-profile route | Implemented but unverified | Date/18+ profile validation. |
| `GenderSetupScreen.js` | `GenderSetup`, dynamic required-profile route | Implemented but unverified | Gender/profile save. |
| `CountrySetupScreen.js` | `CountrySetup`, dynamic required-profile route | Implemented but unverified | Country selection and completion. |
| `WelcomeScreen.js` | Not registered | Placeholder or mock | Dormant legacy welcome; not current entry. |
| `RoleSelectionScreen.js` | Not registered | Partially implemented | Legacy Consumer/application choice; does not grant approval. |
| `PhotoUploadScreen.js` | Not registered | Partially implemented | Legacy local photo selection; not current persisted onboarding flow. |
| `InterestsScreen.js` | Not registered | Placeholder or mock | Local chip selection; Continue announces deferral. |
| `LocationPermissionScreen.js` | Not registered | Placeholder or mock | Both actions navigate; no actual geolocation permission/location integration. |

The profile stack renders only the presently required step; it is not a permanent stack of all historical onboarding screens. `RootNavigator.js` also has a profile-load-error retry surface.

### Main — files under `src/screens/main/`

| Screen file | Registered route / audience | Classification | Behavior |
|---|---|---|---|
| `HomeScreen.js` | `Home` tab / Consumer | Implemented but unverified | Active approved-Host grid, filters, stories, call entry. |
| `DiscoverScreen.js` | Not registered | Placeholder or mock | Dormant sample-profile swipe UI. |
| `MatchScreen.js` | `Match` tab / Consumer | Partially implemented | Recommendation actions + Quick Match; T06 applies. |
| `MessageHomeScreen.js` | `Messages` tab / both | Implemented but unverified | Inbox/social/call activity; unread state and presence reads. |
| `ChatDetailScreen.js` | `ChatDetail` / both | Implemented but unverified | Text, access state, gifts, call/invite, report/block actions. |
| `MyProfileScreen.js` | `Profile` tab / both | Implemented but unverified | Role-specific own profile and feature entry points. |
| `UserProfileScreen.js` | `UserProfile` / both | Implemented but unverified | Safe other-person profile, role-specific actions/media/identity. |
| `EditProfileScreen.js` | `EditProfile` / both | Partially implemented | Name/bio and gated photo upload. |
| `FollowingScreen.js` | `FollowingList` / both | Implemented but unverified | Role-specific following identities and navigation. |
| `BlockedUsersScreen.js` | `BlockedUsers` / both | Implemented but unverified | Owned block identities and unblock. |
| `VideoCallScreen.js` | `VideoCall` / both | Partially implemented | RTC, reconnection/payment lifecycle, gifts/media controls. |
| `CallSummaryScreen.js` | `CallSummary` / both | Implemented but unverified | Authoritative call outcome and review entry. |
| `WalletScreen.js` | `Wallet` / Consumer | Implemented but unverified | Balance and bounded credit ledger; generic adjustment labels. |
| `RechargeHubScreen.js` | `RechargeHub` / Consumer | Partially implemented | Reads real wallet; recharge unavailable. |
| `PaymentMethodScreen.js` | `PaymentMethod` / Consumer | Placeholder or mock | Checkout unavailable. |
| `PaymentScreen.js` | `Payment` / Consumer | Placeholder or mock | Payments unavailable. |
| `GiftLedgerScreen.js` | `GiftLedger` / Consumer | Placeholder or mock | Gift history unavailable, even though backend gift records exist. |
| `LeaderboardScreen.js` | `Leaderboard` / both | Placeholder or mock | Gift ranking unavailable. |
| `RewardsScreen.js` | `Rewards` / Consumer | Implemented but unverified | Daily/tasks claims and entitlement balances; some copy stale. |
| `MyLevelScreen.js` | `MyLevel` / Consumer | Implemented but unverified | Purchase-based level/milestone display/claims. |
| `VIPStoreScreen.js` | `VIPStore` / Consumer | Partially implemented | Server membership/plans state, checkout unavailable. |
| `VipInfoScreen.js` | `VipInfo` / Consumer | Placeholder or mock | Static explanatory membership copy and status navigation. |
| `WhoViewedMeScreen.js` | `WhoViewedMe` / Consumer | Implemented but unverified | Server count and VIP-gated identities. |
| `StoryViewerScreen.js` | `StoryViewer` / both | Implemented but unverified | Image/video story viewer with expiry and foreground lifecycle. |
| `MomentsScreen.js` | `Moments` / both | Placeholder or mock | Feed unavailable. |
| `InviteEarnScreen.js` | `InviteEarn` / both | Placeholder or mock | Referral rewards unavailable. |
| `SettingsScreen.js` | `Settings` / both | Partially implemented | Logout/block list work in code; account changes disabled. |
| `HelpSupportScreen.js` | `HelpSupport` / both | Placeholder or mock | Disabled support/FAQ/privacy entries. |

### Host — files under `src/screens/host/`

| Screen file | Registered route / audience | Classification | Behavior |
|---|---|---|---|
| `HostApplicationScreen.js` | `HostApplication` / Consumer | Partially implemented | Application wizard, media/capture/payout preference, submission/status. |
| `HostDashboardScreen.js` | `Connect` tab / approved Host | Implemented but unverified | Availability toggle, Consumer discovery and opportunities; story add disabled. |
| `HostActivityScreen.js` | `Activity` tab / approved Host | Implemented but unverified | Host activity/visitor/follower views and safe public identities. |
| `HostVisitorsScreen.js` | `HostVisitors` / approved Host | Implemented but unverified | Reuses HostActivity with Visitors initial tab. |
| `HostEarningsScreen.js` | `HostEarnings` / approved Host | Implemented but unverified | Pending internal equivalents only. |
| `HostPendingScreen.js` | Not registered | Partially implemented | Dormant pending-status screen; current application/profile paths handle status. |

`MainTabs` is the shared stack container. Consumers receive Home/Match/Messages/Profile; approved Hosts receive Connect/Messages/Activity/Profile. Consumer wallet/reward/payment/application routes and Host earnings/visitor routes are conditionally registered. Approval, not the legacy `role` string, selects the active shell. Incoming-call UI wraps the completed-profile application; Quick Match listening is composed into the call-listener flow.

## Complete reusable component inventory

All paths below are under `src/components/`. Local component tests passing does not verify their native/cloud dependencies.

| File | Classification | Purpose / limitations |
|---|---|---|
| `AmiraIdentity.js` | Implemented but unverified | Fetch/show/copy identity, own/public variants. |
| `AmiraLevelBadge.js` | Implemented but unverified | Level presentation. |
| `AnchoredMenu.js` | Implemented but unverified | Reusable anchored action menu. |
| `CountrySelectorModal.js` | Implemented but unverified | Search/select country data. |
| `DiscoveryFilterModal.js` | Implemented but unverified | Draft/apply/clear discovery filters. |
| `FreeNowBanner.js` | Placeholder or mock | Mounted but returns null; no notification service. |
| `GiftingLeaderboard.js` | Placeholder or mock | Ranking unavailable text. |
| `GiftTray.js` | Partially implemented | Server catalog/send with retry request identity; funding/configuration gaps. |
| `HostCard.js` | Implemented but unverified | Public Host photos/rate/availability and actions. |
| `IncomingCallCard.js` | Implemented but unverified | Safe identity and answer/decline interaction. |
| `IncomingCallListener.js` | Implemented but unverified | Session-owned foreground ringing subscription and modal. |
| `LoadingSpinner.js` | Implemented but unverified | Loading presentation. |
| `NudgeInbox.js` | Placeholder or mock | Dormant sample nudge records, not real events. |
| `PaystackWebView.js` | Placeholder or mock | Dormant generic WebView wrapper; no active checkout/provider verification. |
| `QuickMatchListener.js` | Implemented but unverified | Polling offer lifecycle and modal; backend role defect remains. |
| `QuickMatchOfferCard.js` | Implemented but unverified | Timed accept/decline with call navigation. |
| `ReportUserModal.js` | Implemented but unverified | Reasons/details and real report submission. |
| `RtcVideoView.js` | Implemented but unverified | Agora local/remote native surfaces; simulator renders no actual provider media. |
| `SponsoredCallInviteBanner.js` | Implemented but unverified | Server invitation display/response. |
| `VIPBadge.js` | Implemented but unverified | VIP presentation. |

## Service/backend ownership map

| Domain | Client source (`src/services/` unless noted) | Backend source (`functions/src/`) | Classification |
|---|---|---|---|
| Auth/session | `firebaseService.js`, `sessionTerminationService.js`, `applicationStorageService.js`, `context/UserContext.js`, session/action hooks | Firebase Auth; `accountRole.js` | Implemented but unverified; unavailable auth methods separately identified. |
| Identity | `amiraIdentityService.js`, `publicIdentityService.js`, `socialBackend.js` | `amiraIdentity.js`, `amiraIdDomain.js`, `publicIdentity.js` | Implemented but unverified |
| Discovery/profiles | `discoveryService.js`, `hostProfileService.js`, `discoveryFilterStore.js` | `hostDiscovery.js`, `hostDiscoveryDomain.js` | Implemented but unverified |
| Social/privacy | `followService.js`, `blockService.js`, `reportService.js`, `profileViewService.js` | `socialMessaging.js`, `profileViews.js`, discovery cleanup | Implemented but unverified |
| Messaging | `messagingService.js`, `chatPassService.js`, `noticeService.js`, message context | `socialMessaging.js`, `messageEntitlements.js` | Implemented but unverified; monetized flow partial |
| Host | `hostApplicationService.js`, `hostConnectService.js`, `hostActivityService.js`, `hostEarningsService.js` | `hostConnect.js`, `hostActivity.js`, `hostActivityDomain.js` | Partially implemented; no approval/payout administration |
| Calls | `callService.js`, `callNavigationService.js`, `callDomain.js`, `callUiState.js`, `rtcService.js`, `billingService.js` | `index.js`, `callDomain.js`, `callPreflight.js`, `callPaymentLifecycle.js`, `callRecovery.js`, `connectionAccounting.js`, `freeVideoEntitlement.js` | Partially implemented; pure/mocked subsets verified |
| Call outcomes | `callHistoryService.js`, `callReviewService.js` | `callReviews.js`, history writing in call/recovery code | Implemented but unverified |
| Matching/invites | `quickMatchService.js`, `sponsoredInviteService.js` | Matching/invite service and domain files | Partially implemented; T06 |
| Credits/gifts | `creditWalletService.js`, `giftService.js` | `creditService.js`, `creditDomain.js`, `giftService.js`, `giftDomain.js`, `economyDomain.js` | Partially implemented |
| Rewards/levels | `rewardsService.js`, `levelService.js` | `consumerRewards.js`, `consumerRewardTasks.js`, `rewardTaskDomain.js`, `rewardEvidence.js`, `checkInDomain.js`, `consumerLevels.js`, `levelDomain.js` | Implemented but unverified |
| VIP | `vipService.js` | `vipService.js`, `vipDomain.js` | Partially implemented |
| Media | `mediaService.js` | Storage rules; authorization helpers in VIP service | Partially implemented |
| Presence | `presenceService.js`, `utils/socialDomain.js` | Firestore presence documents | Broken freshness behavior |
| Device feedback | `soundService.js`, `hapticService.js` | None | Implemented but unverified on device |
| Legacy/disabled | `agoraService.js`, `paystackService.js`, `socketService.js`, `moderationService.js`, `translationService.js`, `introductionService.js` | None completing these legacy boundaries | Placeholder or mock; active replacements identified above |

## Backend exported operations

All exports below are defined in `functions/src/index.js`. Existence is not proof of deployment. Authenticated callable APIs are implemented but unverified as deployed integrations; financial/matching caveats above apply.

| Group | Exported operations |
|---|---|
| Calls | `startVideoCall`, `respondToVideoCall`, `getVideoCallRtcCredentials`, `acknowledgeVideoConnected`, `syncVideoCallPaymentState`, `confirmPaidContinuation`, `settleVideoCallIncrement`, `endVideoCall`, `reportVideoCallConnection` |
| Rewards | `getConsumerRewards`, `claimDailyCheckIn`, `getConsumerRewardTasks`, `claimConsumerRewardTask` |
| Wallet | `getCreditWallet`, `listCreditHistory`, `initializeCreditRecharge`, `verifyCreditRecharge` (purchase boundary unavailable) |
| Identity | `getRelationshipCapability`, `getMessageIdentity`, `getCallParticipantIdentities`, `listOwnedBlockedIdentities`, `ensureAmiraId` |
| Messaging/views | `sendTextMessage`, `getChatAccess`, `trackProfileView`, `listProfileViews`, `syncFriendship` |
| Gifts | `getGiftCatalog`, `sendGift`, `getPublicHostGifts` |
| VIP | `getVipState`, `getVipPlans`, `initializeVipPurchase`, `verifyVipPurchase`, `authorizeVipContent`, `authorizePhotoMessage` (purchase boundary unavailable) |
| Quick Match | `startQuickMatch`, `getQuickMatchState`, `getQuickMatchOffer`, `respondToQuickMatch`, `cancelQuickMatch` |
| Sponsored invitations | `sendSponsoredCallInvite`, `getSponsoredCallInvites`, `respondToSponsoredCallInvite` |
| Reviews/level | `getCallReviewStatus`, `submitCallReview`, `getMyAmiraLevel`, `claimAmiraLevelMilestone`, `getConsumerAmiraLevel` |
| Discovery | `getDiscoveryHosts`, `getPublicHostProfile`, `setHostLike`, `hideDiscoveryHost`, `blockAndRemoveSocial` |
| Host | `getHostActivity`, `getPublicConsumerProfile`, `getHostAvailability`, `setHostAvailability`, `getHostConnectConsumers`, `getHostConnectToday` |
| Scheduled | `reconcileExpiredVideoCalls` every minute; `reconcileSponsoredCallInvites` every five minutes |
| Firestore triggers | `onFollowFriendship`, `onBlockRemoveSocial` |

`_test` is a test helper export, not an operational API. No provider payment webhook, admin approval, payout transfer, withdrawal, or account-removal endpoint was found.

## Database and security inventory

These are source-defined paths, not an inventory of existing live records. Sources: `firestore.rules`, `storage.rules`, and service implementations.

| Collections / paths | Intended ownership / use | Classification |
|---|---|---|
| `users`, `amiraIds` | Private user profile, approval/settings/compatibility total; server identity registry. | Implemented but unverified rules/integration |
| User `following`, `blocked`, `likes`, `discoveryHidden`, `profileViews`, `notices`, `entitlements` | Relationship/access/notice and view state with path-specific permissions. | Implemented but unverified |
| `presence`, `friendships` | Presence and backend-maintained social relationship state. | Partially implemented; presence issue |
| `conversations/{id}/messages` | Participant reads, server message writes; client own read-marker updates. | Implemented but unverified |
| `reports`, `hostApplications` | User reports and owned application evidence references; privileged review access. | Partially implemented; admin workflow absent |
| `calls`, `activeCallLocks`, `callHistory`, `callReviews`, `hostReputation` | Server call lifecycle, occupancy, history/reviews. | Implemented but unverified |
| `creditWallets/{uid}/ledger`, `creditTransactions` | Wallet provenance and accounting movements; callable-mediated private wallet access. | Implemented but unverified |
| `paymentAttempts`, `paymentReferences` | Recharge attempt/deduplication foundation. | Partially implemented |
| `hostEarnings` and gift subledger, `platformRevenue` | Internal pending equivalents and platform accounting. | Partially implemented; no cash release/payout lifecycle |
| `messageAccess/{id}/unlocks` | Paid conversation window records/refund state. | Partially implemented |
| `giftTransactions`, `hostGiftAggregates`, `giftConfig` | Gift accounting, public aggregates, trusted catalog/economics. | Partially implemented/config-dependent |
| `consumerRewards` and claims/messageTransactions/chatWindows | Non-cash entitlement balances and usage. | Implemented but unverified |
| `consumerRewardConfig`, `consumerRewardEvidence`, `consumerRewardClaims`, `economyConfig` | Trusted policy, evidence and claims; client cannot award itself. | Implemented but unverified |
| `consumerLevels`, milestoneClaims/qualifyingPurchases, `levelConfig` | Purchase-derived progress and milestone awards. | Implemented but unverified |
| `vipMemberships`, purchases, `vipConfig`, `vipPaymentAttempts`, `vipContent` | Trusted memberships/content authorization foundation. | Partially implemented |
| `quickMatchConfig`, `quickMatchActive`, `quickMatchRequests/.../requests` | Matching configuration/reservation/lifecycle. | Partially implemented |
| `sponsoredCallInvites`, `sponsoredInvitePairs` | Server invitation lifecycle/deduplication. | Implemented but unverified |
| Storage `users/{uid}/profile`, `gallery`, `intro-video` | Owned upload/delete; signed-in public reads; image/video size/type checks. | Partially implemented due upload gate |
| Storage `users/{uid}/verification/...` | Owner/admin private read, application-state-controlled edit/delete. | Partially implemented; evidence verification/review absent |
| Withdrawal/payout/admin audit records | No completed source-defined lifecycle found. | Missing |

Rules generally deny unmatched paths. Financial writes are server-owned or privileged; Firebase Admin SDK operations bypass client rules, so their callable authorization remains essential. Rules deployment and adversarial emulator behavior were not verified during this inspection.
