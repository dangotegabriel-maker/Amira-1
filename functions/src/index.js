'use strict';
const {initializeApp}=require('firebase-admin/app');
const {getFirestore,FieldValue,Timestamp}=require('firebase-admin/firestore');
const {onCall,onRequest,HttpsError}=require('firebase-functions/v2/https');
const {onSchedule}=require('firebase-functions/v2/scheduler');
const {defineSecret,defineString}=require('firebase-functions/params');
const {RtcTokenBuilder,RtcRole}=require('agora-token');
const crypto=require('node:crypto');
const D=require('./callDomain');
const {isConsumer}=require('./accountRole');
const P=require('./callPaymentLifecycle');
const E=require('./economyDomain');
const F=require('./freeVideoEntitlement');
const {createConsumerRewards}=require('./consumerRewards');
initializeApp(); const db=getFirestore();
const AGORA_APP_CERTIFICATE=defineSecret('AGORA_APP_CERTIFICATE');
const AGORA_APP_ID=defineString('AGORA_APP_ID',{default:''});
// The deploy script stores 'not-configured' until a real certificate is added.
const agoraReady=(appId,certificate)=>/^[0-9a-f]{32}$/i.test(String(appId||''))&&/^[0-9a-f]{32}$/i.test(String(certificate||''));
const region='us-central1';
const callable={region,enforceAppCheck:false};
const recovery=require('./callRecovery').createCallRecovery({db,FieldValue,HttpsError});
const paymentLifecycle=P.createCallPaymentLifecycle({db,FieldValue,HttpsError,recovery});
const consumerLevels=require('./consumerLevels').createConsumerLevels({db,FieldValue,HttpsError});
const memberJourney=require('./memberJourney').createMemberJourney({db,FieldValue,HttpsError,levels:consumerLevels});
const consumerRewards=createConsumerRewards({db,FieldValue,HttpsError,journey:memberJourney});
const consumerRewardTasks=require('./consumerRewardTasks').createConsumerRewardTasks({db,FieldValue,HttpsError});
const PAYSTACK_SECRET_KEY=defineSecret('PAYSTACK_SECRET_KEY');
const creditService=require('./creditService').createCreditService({db,FieldValue,HttpsError,packages:require('./creditPackages').DEFAULT_CREDIT_PACKAGES});
const paystack=require('./paystack').createPaystack({secretKey:()=>PAYSTACK_SECRET_KEY.value()});
const paystackCallable={...callable,secrets:[PAYSTACK_SECRET_KEY]};
const checkoutEmail=(request)=>{const email=request.auth?.token?.email;return typeof email==='string'&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)?email:`u${request.auth.uid.replace(/[^A-Za-z0-9]/g,'').slice(0,40).toLowerCase()}@example.com`;};
const socialMessaging=require('./socialMessaging').createSocialMessaging({db,FieldValue,HttpsError});
const giftService=require('./giftService').createGiftService({db,FieldValue,HttpsError,fallbackConfig:require('./giftCatalog').starterGiftConfig});
const vipService=require('./vipService').createVipService({db,FieldValue,Timestamp,HttpsError});
const quickMatchService=require('./quickMatchService').createQuickMatchService({db,FieldValue,Timestamp,HttpsError,
  createRtc:(callId,consumerUid,hostUid)=>{let consumerRtcUid=randomRtcUid(),hostRtcUid=randomRtcUid();while(hostRtcUid===consumerRtcUid)hostRtcUid=randomRtcUid();return {channelName:`amira_${callId}_${crypto.randomBytes(8).toString('hex')}`,uids:{[consumerUid]:consumerRtcUid,[hostUid]:hostRtcUid}};}});
const sponsoredInviteService=require('./sponsoredInviteService').createSponsoredInviteService({db,FieldValue,HttpsError,
  createRtc:(callId,consumerUid,hostUid)=>{let consumerRtcUid=randomRtcUid(),hostRtcUid=randomRtcUid();while(hostRtcUid===consumerRtcUid)hostRtcUid=randomRtcUid();return {channelName:`amira_${callId}_${crypto.randomBytes(8).toString('hex')}`,uids:{[consumerUid]:consumerRtcUid,[hostUid]:hostRtcUid}};}});
const requireAuth=(request)=>{if(!request.auth?.uid)throw new HttpsError('unauthenticated','Sign in is required.');return request.auth.uid;};
const textId=(value,name)=>{if(typeof value!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(value))throw new HttpsError('invalid-argument',`Invalid ${name}.`);return value;};
const mapError=(error)=>{if(error instanceof HttpsError)return error;const code={
  'self-call':'invalid-argument','unapproved-creator':'failed-precondition','creator-unavailable':'failed-precondition',blocked:'permission-denied','active-call-conflict':'already-exists','not-receiver':'permission-denied','not-ringable':'failed-precondition','not-participant':'permission-denied','demo-profile':'failed-precondition',
}[error.message]||'failed-precondition';return new HttpsError(code,({blocked:'Calls are unavailable for this connection.','active-call-conflict':'A participant is already in another call.','creator-unavailable':'Creator unavailable.','unapproved-creator':'Creator is not approved for calls.','not-ringable':'This call can no longer be answered.','not-participant':'You are not a participant in this call.','self-call':'You cannot call yourself.','demo-profile':'Demo profiles cannot use production calling.'}[error.message]||'The call request could not be completed.'));};
const blockedRefs=(a,b)=>[db.doc(`users/${a}/blocked/${b}`),db.doc(`users/${b}/blocked/${a}`)];
const randomRtcUid=()=>crypto.randomInt(1,2147483647);
const callResult=(id,data)=>({callId:id,status:data.status,callerId:data.callerId,receiverId:data.receiverId,participantIds:data.participantIds,ratePerMinute:data.ratePerMinute,economicsSnapshot:data.economicsSnapshot||null,previewEligible:data.previewEligible,billingMode:data.billingMode,expiresAtMs:data.expiresAtMs});

exports.startVideoCall=onCall(callable,async(request)=>{try{const callerId=requireAuth(request),creatorId=textId(request.data?.creatorId,'creatorId');if(request.data?.termsVersion!=='automatic-paid-v3'||Object.keys(request.data||{}).some(k=>!['creatorId','termsVersion'].includes(k)))throw new HttpsError('invalid-argument','Current automatic paid call terms must be accepted.');await recovery.recoverLock(callerId);await recovery.recoverLock(creatorId);const callRef=db.collection('calls').doc(),callerRef=db.doc(`users/${callerId}`),creatorRef=db.doc(`users/${creatorId}`),callerLock=db.doc(`activeCallLocks/${callerId}`),creatorLock=db.doc(`activeCallLocks/${creatorId}`),entitlementRef=db.doc(`users/${callerId}/entitlements/dailyPreview`);return await db.runTransaction(async(tx)=>{const [callerSnap,creatorSnap,callerLockSnap,creatorLockSnap,entSnap,rewardsSnap,configSnap,vipMembershipSnap,vipConfigSnap,...blocks]=await Promise.all([tx.get(callerRef),tx.get(creatorRef),tx.get(callerLock),tx.get(creatorLock),tx.get(entitlementRef),tx.get(db.doc('consumerRewards/'+callerId)),tx.get(db.doc('economyConfig/current')),tx.get(db.doc('vipMemberships/'+callerId)),tx.get(db.doc('vipConfig/current')),...blockedRefs(callerId,creatorId).map((ref)=>tx.get(ref))]);const creator=creatorSnap.data();D.validateStart({authUid:callerId,creatorId,creator,blocked:blocks.some((s)=>s.exists),callerLock:callerLockSnap.exists,creatorLock:creatorLockSnap.exists});if(!callerSnap.exists)throw new Error('caller-missing');if(!isConsumer(callerSnap.data()))throw new HttpsError('permission-denied','Only consumers can start paid host calls.');const rate=creator.hostProfile?.videoRateCredits;if(!Number.isInteger(rate)||rate<=0)throw new Error('invalid-rate');const now=Date.now(),dateKey=D.utcDateKey(),eligible=D.previewEligible(entSnap.data(),dateKey),channelName=`amira_${callRef.id}_${crypto.randomBytes(8).toString('hex')}`;const pricing=require('./vipDomain').callPricing({hostRateCredits:rate,entitlement:vipMembershipSnap.data(),user:callerSnap.data(),nowMs:now,config:vipConfigSnap.data()});const economicsSnapshot={version:'call-economics-v3',baseRatePerMinute:rate,consumerRatePerMinute:pricing.consumerRateCredits,hostEarningBasisPerMinute:pricing.hostEarningBasisCredits,platformAbsorptionPerMinute:pricing.platformAbsorptionCredits,vipPolicyVersion:pricing.policyVersion,billingIncrementSeconds:D.BILLING_INCREMENT_SECONDS,rateUnit:'credits_per_minute',automaticPaidContinuation:true,disclosureAccepted:true,disclosureSource:'consumer_initiated_direct_call',disclosedAtMs:now};const entry=require('./callPreflight').callPreflight({caller:callerSnap.data(),rate:pricing.consumerRateCredits,dailyEligible:eligible,rewards:rewardsSnap.data(),config:configSnap.data()});economicsSnapshot.freeVideoSource=entry.freeVideoSource;economicsSnapshot.freeVideoSeconds=entry.freeVideoAllowanceSeconds;if(!entry.allowed)throw new HttpsError('resource-exhausted','You need Credits to start this video call.',{reason:'insufficient_call_credits',ratePerMinute:pricing.consumerRateCredits,minimumCredits:entry.minimumCredits});let callerRtcUid=randomRtcUid(),creatorRtcUid=randomRtcUid();while(creatorRtcUid===callerRtcUid)creatorRtcUid=randomRtcUid();const data={accountingVersion:3,economicsSnapshot,id:callRef.id,callerId,receiverId:creatorId,participantIds:[callerId,creatorId],status:'ringing',createdAt:FieldValue.serverTimestamp(),createdAtMs:now,expiresAt:Timestamp.fromMillis(now+D.RING_TIMEOUT_SECONDS*1000),expiresAtMs:now+D.RING_TIMEOUT_SECONDS*1000,acceptedAt:null,connectedAt:null,endedAt:null,durationSeconds:0,paidDurationSeconds:0,ratePerMinute:rate,previewEligible:eligible,previewConsumed:false,billingMode:eligible?D.BILLING_MODES.PREVIEW:D.BILLING_MODES.AWAITING_PAID_CONFIRMATION,billedCredits:0,settledIncrements:0,paidStartedAt:null,paidStartedAtMs:null,endedBy:null,endReason:null,rtc:{channelName,uids:{[callerId]:callerRtcUid,[creatorId]:creatorRtcUid}},rtcAcks:{},lastRtcPresenceAt:null};tx.create(callRef,data);const lock={callId:callRef.id,createdAt:FieldValue.serverTimestamp(),expiresAtMs:data.expiresAtMs};tx.create(callerLock,lock);tx.create(creatorLock,lock);return callResult(callRef.id,data);});}catch(e){throw mapError(e);}});

exports.respondToVideoCall=onCall(callable,async(request)=>{try{const uid=requireAuth(request),callId=textId(request.data?.callId,'callId'),action=request.data?.action;if(!['accept','decline'].includes(action))throw new HttpsError('invalid-argument','Action must be accept or decline.');const callRef=db.doc(`calls/${callId}`);return await db.runTransaction(async(tx)=>{const callSnap=await tx.get(callRef);if(!callSnap.exists)throw new HttpsError('not-found','Call not found.');const call=callSnap.data(),creatorRef=db.doc(`users/${call.receiverId}`),callerRef=db.doc(`users/${call.callerId}`);const [creatorSnap,callerSnap,...blocks]=await Promise.all([tx.get(creatorRef),tx.get(callerRef),...blockedRefs(call.callerId,call.receiverId).map(ref=>tx.get(ref))]);D.validateAcceptance({authUid:uid,call,creator:creatorSnap.data()});const lockRefs=call.participantIds.map(id=>db.doc(`activeCallLocks/${id}`)),lockSnaps=await Promise.all(lockRefs.map(ref=>tx.get(ref)));if(action==='decline'){tx.update(callRef,{status:'rejected',endedAt:FieldValue.serverTimestamp(),endedBy:uid,endReason:'declined',billingMode:D.BILLING_MODES.ENDED});tx.set(db.doc(`callHistory/${callId}`),{callId,participantIds:call.participantIds,callerId:call.callerId,receiverId:call.receiverId,createdAt:call.createdAt,endedAt:FieldValue.serverTimestamp(),durationSeconds:0,paidDurationSeconds:0,ratePerMinute:call.ratePerMinute,billedCredits:0,billingMode:call.billingMode,previewConsumed:false,endReason:'declined',status:'rejected'});lockSnaps.forEach((lock,i)=>{if(lock.data()?.callId===callId)tx.delete(lockRefs[i]);});return {callId,status:'rejected'};}if(!callerSnap.exists||!isConsumer(callerSnap.data())||callerSnap.data().isDemo||blocks.some(s=>s.exists))throw new HttpsError('permission-denied','This call can no longer be answered.');if(lockSnaps.some(lock=>!lock.exists||lock.data()?.callId!==callId))throw new HttpsError('already-exists','A participant is already in another call.');tx.update(db.doc(`activeCallLocks/${call.callerId}`),{expiresAtMs:Date.now()+require('./connectionAccounting').CONNECTING_TIMEOUT_MS});tx.update(db.doc(`activeCallLocks/${call.receiverId}`),{expiresAtMs:Date.now()+require('./connectionAccounting').CONNECTING_TIMEOUT_MS});tx.update(callRef,{status:'connecting',acceptedAt:FieldValue.serverTimestamp(),connectingDeadlineMs:Date.now()+require('./connectionAccounting').CONNECTING_TIMEOUT_MS,expiresAtMs:Date.now()+require('./connectionAccounting').CONNECTING_TIMEOUT_MS});tx.update(creatorRef,{'hostStatus.availability':'busy','hostStatus.preCallAvailability':creatorSnap.data().hostStatus?.availability||'online'});return {callId,status:'connecting'};});}catch(e){throw mapError(e);}});

exports.getVideoCallRtcCredentials=onCall({...callable,secrets:[AGORA_APP_CERTIFICATE]},async(request)=>{try{const uid=requireAuth(request),callId=textId(request.data?.callId,'callId'),appId=AGORA_APP_ID.value(),certificate=AGORA_APP_CERTIFICATE.value();if(!agoraReady(appId,certificate))throw new HttpsError('failed-precondition','Video calling is temporarily unavailable.');const snap=await db.doc(`calls/${callId}`).get();if(!snap.exists)throw new HttpsError('not-found','Call not found.');const call=snap.data();D.assertParticipant(uid,call);if(!['connecting','connected','reconnecting'].includes(call.status))throw new HttpsError('failed-precondition','RTC access is not authorized for this call.');const rtcUid=D.sanitizeRtcUid(call.rtc?.uids?.[uid]),expiresAt=Math.floor(Date.now()/1000)+D.RTC_TOKEN_SECONDS,token=RtcTokenBuilder.buildTokenWithUid(appId,certificate,call.rtc.channelName,rtcUid,RtcRole.PUBLISHER,D.RTC_TOKEN_SECONDS,D.RTC_TOKEN_SECONDS);return {appId,channelName:call.rtc.channelName,token,rtcUid,expiresAt:expiresAt*1000};}catch(e){throw mapError(e);}});

exports.acknowledgeVideoConnected=onCall(callable,async(request)=>{try{const uid=requireAuth(request),callId=textId(request.data?.callId,'callId');return await db.runTransaction(async(tx)=>{const ref=db.doc(`calls/${callId}`),snap=await tx.get(ref);if(!snap.exists)throw new HttpsError('not-found','Call not found.');const call=snap.data();D.assertParticipant(uid,call);if(!['connecting','connected','reconnecting'].includes(call.status))throw new Error('invalid-state');if(['connected','reconnecting'].includes(call.status))return callResult(callId,call);if(Date.now()>=(call.connectingDeadlineMs||Infinity))throw new HttpsError('deadline-exceeded','Connection deadline expired.');const acks={...(call.rtcAcks||{}),[uid]:{remotePresent:true,atMs:Date.now()}},patch={rtcAcks:acks,lastRtcPresenceAt:FieldValue.serverTimestamp()};if(D.shouldConnect(acks,call.participantIds)&&call.participantIds.every(id=>Date.now()-acks[id].atMs<require('./connectionAccounting').CONNECTION_LEASE_MS)){const entitlementRef=db.doc(`users/${call.callerId}/entitlements/dailyPreview`),entSnap=await tx.get(entitlementRef),dateKey=D.utcDateKey(),eligible=!['quick_match','sponsored_invite'].includes(call.source)&&D.previewEligible(entSnap.data(),dateKey);const [rewardSnap,configSnap]=await Promise.all([tx.get(db.doc('consumerRewards/'+call.callerId)),tx.get(db.doc('economyConfig/current'))]);let allowance=F.selectFreeVideoAllowance({dailyEligible:eligible,rewards:rewardSnap.data(),config:configSnap.data()});if(call.source==='quick_match'){const Q=require('./quickMatchDomain'),requestRef=db.doc(`quickMatchRequests/${call.callerId}/requests/${call.quickMatchRequestId}`),activeRef=db.doc(`quickMatchActive/${call.callerId}`),requestSnap=await tx.get(requestRef);if(!requestSnap.exists||requestSnap.data()?.callId!==callId||requestSnap.data()?.fundingStatus!=='reserved')throw new HttpsError('failed-precondition','Quick Match reservation is unavailable.');const consumed=Q.consume(rewardSnap.data());tx.update(db.doc('consumerRewards/'+call.callerId),{...consumed,updatedAt:FieldValue.serverTimestamp()});tx.update(requestRef,{status:'connected',fundingStatus:'consumed',connectedAt:FieldValue.serverTimestamp()});tx.update(activeRef,{status:'connected',fundingStatus:'consumed',connectedAt:FieldValue.serverTimestamp()});allowance={freeVideoSource:allowance.freeVideoSource==='consumer_rewards'?'quick_match_intro_plus_rewards':'quick_match_intro',freeVideoAllowanceSeconds:Q.INTRO_SECONDS+allowance.freeVideoAllowanceSeconds,freeVideoRewardSeconds:allowance.freeVideoAllowanceSeconds};patch.quickMatchCommitted=true;}if(call.source==='sponsored_invite'){const sponsored=require('./sponsoredInviteDomain').SPONSORED_SECONDS;allowance={freeVideoSource:allowance.freeVideoAllowanceSeconds>0?'sponsored_invite_plus_rewards':'sponsored_invite',freeVideoAllowanceSeconds:sponsored+allowance.freeVideoAllowanceSeconds,freeVideoRewardSeconds:allowance.freeVideoAllowanceSeconds};tx.update(db.doc('sponsoredCallInvites/'+call.sponsoredInviteId),{status:'connected',connectedAt:FieldValue.serverTimestamp()});patch.sponsoredSeconds=sponsored;patch.sponsoredConnectedSeconds=0;}Object.assign(patch,allowance,{freeVideoConsumedSeconds:0});patch.status='connected';patch.connectedAt=FieldValue.serverTimestamp();patch.connectedAtMs=Date.now();const rewardEvidence=require('./rewardEvidence');rewardEvidence.record(tx,db,FieldValue,{consumerUid:call.callerId,criterion:'CONNECTED_VIDEO_CALL',eventId:callId,occurredAtMs:patch.connectedAtMs,metadata:{hostUid:call.receiverId,callId,source:call.source||'direct'}});if(call.source==='quick_match')rewardEvidence.record(tx,db,FieldValue,{consumerUid:call.callerId,criterion:'QUICK_MATCH_CONNECTED',eventId:call.quickMatchRequestId||callId,occurredAtMs:patch.connectedAtMs,metadata:{hostUid:call.receiverId,callId}});if([2,3].includes(call.accountingVersion))patch.connection={state:'connected',epoch:0,segmentStartedAtMs:patch.connectedAtMs,connectedMs:0,freeMs:0,paidMs:0,leaseUntilMs:patch.connectedAtMs+require('./connectionAccounting').CONNECTION_LEASE_MS,participants:Object.fromEntries(call.participantIds.map(id=>[id,{state:'connected',sequence:0,lastSeenAtMs:patch.connectedAtMs}]))};Object.assign(patch,P.connectedPaymentFields(patch.connectedAtMs,eligible,allowance.freeVideoAllowanceSeconds));if([2,3].includes(call.accountingVersion))patch.expiresAtMs=patch.connection.leaseUntilMs;patch.previewEligible=allowance.freeVideoSource==='daily_preview';patch.previewConsumed=patch.previewEligible;patch.billingMode=allowance.freeVideoAllowanceSeconds>0?D.BILLING_MODES.PREVIEW:D.BILLING_MODES.AWAITING_PAID_CONFIRMATION;if(patch.previewConsumed)tx.set(entitlementRef,{dateKey,consumed:true,consumedAt:FieldValue.serverTimestamp(),callId},{merge:false});}tx.update(ref,patch);return {callId,status:patch.status||'connecting',billingMode:patch.billingMode||call.billingMode,previewEligible:patch.previewEligible??call.previewEligible};});}catch(e){throw mapError(e);}});

exports.syncVideoCallPaymentState=onCall(callable,async(request)=>{
  try { const uid=requireAuth(request),callId=textId(request.data?.callId,'callId');
    return await paymentLifecycle.synchronize(callId,uid);
  } catch(e) { throw mapError(e); }
});

exports.confirmPaidContinuation=onCall(callable,async(request)=>{
  try { const uid=requireAuth(request),callId=textId(request.data?.callId,'callId');
    return await paymentLifecycle.confirm(callId,uid);
  } catch(e) { throw mapError(e); }
});

exports.settleVideoCallIncrement=onCall(callable,async(request)=>{try{const uid=requireAuth(request),callId=textId(request.data?.callId,'callId');const current=await db.doc(`calls/${callId}`).get();if([2,3].includes(current.data()?.accountingVersion))return await recovery.run(callId,uid,'settle');return await db.runTransaction(async(tx)=>{const callRef=db.doc(`calls/${callId}`),callSnap=await tx.get(callRef);if(!callSnap.exists)throw new HttpsError('not-found','Call not found.');const call=callSnap.data();D.assertParticipant(uid,call);if(call.status!=='connected'||call.billingMode!==D.BILLING_MODES.PAID)throw new HttpsError('failed-precondition','Paid billing is not active.');const next=(call.settledIncrements||0)+1,available=(call.paidSessionStartIncrement||0)+D.payableIncrementCount({paidStartedAtMs:call.paidStartedAtMs});if(next>available)return {settled:false,nextEligibleAtMs:call.paidStartedAtMs+(next-(call.paidSessionStartIncrement||0))*D.BILLING_INCREMENT_SECONDS*1000};const ledgerRef=db.doc(`creditTransactions/${D.settlementId(callId,next)}`),ledgerSnap=await tx.get(ledgerRef);if(ledgerSnap.exists)return {settled:true,idempotent:true,...ledgerSnap.data()};const consumerRef=db.doc(`users/${call.callerId}`),creatorRef=db.doc(`users/${call.receiverId}`),consumerSnap=await tx.get(consumerRef),creatorSnap=await tx.get(creatorRef),configSnap=await tx.get(db.doc('economyConfig/current')),hostAccountingRef=db.doc('hostEarnings/'+call.receiverId),platformAccountingRef=db.doc('platformRevenue/creditsEquivalent'),hostAccounting=await tx.get(hostAccountingRef),platformAccounting=await tx.get(platformAccountingRef),credits=D.incrementCredits(call.ratePerMinute),balance=consumerSnap.data()?.wallet?.creditBalance||0;if(balance<credits){tx.update(callRef,{...P.awaitingPaymentFields(Date.now()),endReason:'insufficient_credits'});return {settled:false,insufficientCredits:true};}const allocation=E.buildInteractionAllocation({grossCreditsSpent:credits,transactionType:'video_call_increment',consumerUid:call.callerId,hostUid:call.receiverId,sourceId:callId,createdAt:FieldValue.serverTimestamp(),idempotencyKey:ledgerRef.id,policy:E.economyPolicy(configSnap.data())});const ledger={...allocation,transactionId:ledgerRef.id,consumerId:call.callerId,creatorId:call.receiverId,callId,type:'video_call_increment',credits,grossCredits:credits,platformFeeCredits:allocation.platformFeeCredits,creatorNetCredits:allocation.hostShareCreditsEquivalent,commissionPolicy:allocation.commissionPolicyVersion,billingIncrement:next,idempotencyKey:ledgerRef.id,createdAt:FieldValue.serverTimestamp()};tx.update(consumerRef,{'wallet.creditBalance':balance-credits});tx.set(hostAccountingRef,{hostUid:call.receiverId,pendingCreditsEquivalent:E.nonnegativeInteger((hostAccounting.data()?.pendingCreditsEquivalent||0)+allocation.hostShareCreditsEquivalent),updatedAt:FieldValue.serverTimestamp()},{merge:true});tx.set(platformAccountingRef,{accruedCreditsEquivalent:E.nonnegativeInteger((platformAccounting.data()?.accruedCreditsEquivalent||0)+allocation.platformFeeCredits),updatedAt:FieldValue.serverTimestamp()},{merge:true});tx.create(ledgerRef,ledger);tx.update(callRef,{settledIncrements:next,billedCredits:(call.billedCredits||0)+credits,lastRtcPresenceAt:FieldValue.serverTimestamp()});return {settled:true,transactionId:ledgerRef.id,incrementNumber:next,credits,balance:balance-credits};});}catch(e){throw mapError(e);}});

exports.endVideoCall=onCall(callable,async(request)=>{try{const uid=requireAuth(request),callId=textId(request.data?.callId,'callId'),reason=String(request.data?.reason||'participant_ended').slice(0,64);const current=await db.doc(`calls/${callId}`).get();if([2,3].includes(current.data()?.accountingVersion))return await recovery.run(callId,uid,'end',{reason});return await db.runTransaction(async(tx)=>{const callRef=db.doc(`calls/${callId}`),snap=await tx.get(callRef);if(!snap.exists)throw new HttpsError('not-found','Call not found.');const call=snap.data();D.assertParticipant(uid,call);if(D.TERMINAL_STATUSES.has(call.status))return {callId,status:call.status,idempotent:true,durationSeconds:call.durationSeconds||0,paidDurationSeconds:call.paidDurationSeconds||0,billedCredits:call.billedCredits||0};const creatorRef=db.doc(`users/${call.receiverId}`),creatorSnap=await tx.get(creatorRef),now=Date.now(),duration=call.connectedAtMs?Math.max(0,Math.floor((now-call.connectedAtMs)/1000)):0,paidDuration=call.paidStartedAtMs?Math.max(0,Math.floor((now-call.paidStartedAtMs)/1000)):0;const lockRefs=call.participantIds.map(id=>db.doc(`activeCallLocks/${id}`)),lockSnaps=await Promise.all(lockRefs.map(ref=>tx.get(ref)));const consumeFreeVideo=await F.prepareFreeVideoConsumption({tx,db,FieldValue,callRef,call,nowMs:now});consumeFreeVideo();tx.update(callRef,{status:'ended',billingMode:D.BILLING_MODES.ENDED,endedAt:FieldValue.serverTimestamp(),endedAtMs:now,endedBy:uid,endReason:reason,durationSeconds:duration,paidDurationSeconds:paidDuration});tx.set(db.doc(`callHistory/${callId}`),{callId,participantIds:call.participantIds,callerId:call.callerId,receiverId:call.receiverId,createdAt:call.createdAt,acceptedAt:call.acceptedAt,connectedAt:call.connectedAt,endedAt:FieldValue.serverTimestamp(),durationSeconds:duration,paidDurationSeconds:paidDuration,ratePerMinute:call.ratePerMinute,billedCredits:call.billedCredits||0,billingMode:call.billingMode,previewConsumed:call.previewConsumed===true,endReason:reason,status:'ended'},{merge:false});lockSnaps.forEach((lock,i)=>{if(lock.data()?.callId===callId)tx.delete(lockRefs[i]);});if(creatorSnap.exists&&creatorSnap.data().hostStatus?.availability==='busy'&&(!lockSnaps[call.participantIds.indexOf(call.receiverId)]?.exists||lockSnaps[call.participantIds.indexOf(call.receiverId)].data().callId===callId))tx.update(creatorRef,{'hostStatus.availability':creatorSnap.data().hostStatus?.preCallAvailability==='offline'?'offline':'online','hostStatus.preCallAvailability':FieldValue.delete()});return {callId,status:'ended',durationSeconds:duration,paidDurationSeconds:paidDuration,billedCredits:call.billedCredits||0};});}catch(e){throw mapError(e);}});

exports.reportVideoCallConnection=onCall(callable,async(request)=>{
  const uid=requireAuth(request),callId=textId(request.data?.callId,'callId');
  const {callId:ignored,...event}=request.data||{};
  return recovery.run(callId,uid,'event',event);
});
exports.reconcileExpiredVideoCalls=onSchedule({region,schedule:'every 1 minutes'},async()=>{
  const snapshot=await db.collection('calls').where('status','in',['requesting','ringing','connecting','connected','reconnecting']).where('expiresAtMs','<=',Date.now()).limit(200).get();
  for(const entry of snapshot.docs){
    if([2,3].includes(entry.data().accountingVersion))await recovery.run(entry.id,null,'reconcile');
    else if(entry.data().status==='connected'){await paymentLifecycle.synchronize(entry.id);await recovery.run(entry.id,null,'reconcile');}
    else await recovery.run(entry.id,null,'reconcile');
  }
  // Page all locks: missing legacy expiry fields and healthy earlier pages
  // must not starve orphan recovery. Each deletion rechecks the referenced call.
  let cursor=null;
  do {
    let query=db.collection('activeCallLocks').orderBy('__name__').limit(200);
    if(cursor)query=query.startAfter(cursor);
    const page=await query.get();
    for(const entry of page.docs)await recovery.recoverLock(entry.id);
    cursor=page.docs.length===200?page.docs[page.docs.length-1]:null;
  } while(cursor);
  cursor=null;
  do {
    let query=db.collection('users').where('role','==','host').where('hostStatus.availability','==','busy').orderBy('__name__').limit(200);
    if(cursor)query=query.startAfter(cursor);
    const page=await query.get();
    for(const entry of page.docs)await recovery.recoverLock(entry.id);
    cursor=page.docs.length===200?page.docs[page.docs.length-1]:null;
  } while(cursor);
});

exports.getConsumerRewards=onCall(callable,async(request)=>{
  try { return await consumerRewards.dashboard(requireAuth(request)); } catch(e) { throw mapError(e); }
});
exports.claimDailyCheckIn=onCall(callable,async(request)=>{
  try { return await consumerRewards.claim(requireAuth(request)); } catch(e) { throw mapError(e); }
});
exports.getConsumerRewardTasks=onCall(callable,async(request)=>{
  try { return await consumerRewardTasks.dashboard(requireAuth(request)); } catch(e) { throw mapError(e); }
});
exports.claimConsumerRewardTask=onCall(callable,async(request)=>{
  try { return await consumerRewardTasks.claim(requireAuth(request),request.data||{}); } catch(e) { throw mapError(e); }
});
exports.getCreditWallet=onCall(callable,request=>creditService.wallet(requireAuth(request),request.data||{}));
exports.listCreditHistory=onCall(callable,request=>creditService.history(requireAuth(request),request.data||{}));
const purchaseHistory=require('./purchaseHistory').createPurchaseHistory({db,HttpsError});
exports.listPurchaseHistory=onCall(callable,request=>purchaseHistory.list(requireAuth(request),request.data||{}));
const {createOffers,packageBonusPercent}=require('./offers');
const offers=createOffers({db,creditService});
exports.listCreditPackages=onCall(callable,async request=>{const uid=requireAuth(request);
  const {firstRecharge,flashSale}=await offers.status(uid);return {packages:packageBonusPercent(creditService.list()),firstRecharge,flashSale};});
exports.initializeCreditRecharge=onCall(paystackCallable,async request=>{
  const uid=requireAuth(request),attempt=await creditService.initialize(uid,request.data||{});
  try{
    const checkout=await paystack.initialize({reference:attempt.reference,email:checkoutEmail(request),amountMinor:attempt.amountMinor,currency:attempt.currency,
      callbackUrl:`https://${region}-${process.env.GCLOUD_PROJECT}.cloudfunctions.net/paystackReturn`,metadata:{ownerUid:uid,packageId:attempt.packageId}});
    await creditService.attachCheckout(uid,attempt.reference,{provider:'paystack',...checkout});
    return {...attempt,provider:'paystack',checkoutUrl:checkout.authorizationUrl};
  }catch(error){await creditService.attachCheckout(uid,attempt.reference,null);console.error('paystack initialize failed',error.message);throw new HttpsError('unavailable','Payment checkout could not be started. Please try again.');}
});
exports.verifyCreditRecharge=onCall(paystackCallable,request=>creditService.verify(requireAuth(request),request.data||{},paystack.verify));
// Paystack calls this after every charge. Only signed events are trusted, and
// credits are granted only after re-verifying the transaction with Paystack.
exports.paystackWebhook=onRequest({region,secrets:[PAYSTACK_SECRET_KEY]},async(req,res)=>{
  if(req.method!=='POST'){res.status(405).send('Method not allowed');return;}
  if(!paystack.validSignature(req.rawBody,req.get('x-paystack-signature'))){res.status(401).send('Invalid signature');return;}
  const event=req.body||{},reference=event.data?.reference;
  if(event.event==='charge.success'&&typeof reference==='string'){
    try{
      if(reference.startsWith('amr_'))await creditService.verifyByReference(reference,paystack.verify);
      else if(reference.startsWith('vip_')){const attempt=await db.doc(`vipPaymentAttempts/${textId(reference,'reference')}`).get();if(attempt.exists)await vipService.verify(attempt.data().ownerUid,{reference},paystack.verify);}
    }catch(error){console.error('paystack webhook settle failed',reference,error.message);}
  }
  res.status(200).send('ok');
});
// Paystack sends the buyer's browser here after checkout.
exports.paystackReturn=onRequest({region},(req,res)=>{
  res.set('Content-Type','text/html; charset=utf-8').status(200).send('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Amira</title></head><body style="font-family:system-ui,sans-serif;background:#FFF7F8;color:#1F1A24;display:flex;min-height:90vh;align-items:center;justify-content:center;text-align:center;padding:24px"><div><h1 style="color:#D61F4B">Payment received</h1><p>Close this window to go back to Amira. Your Credits will show in a moment.</p></div></body></html>');
});
const hostPayouts=require('./hostPayouts').createHostPayouts({db,FieldValue,HttpsError});
exports.getHostPayoutTerms=onCall(callable,request=>{requireAuth(request);return hostPayouts.terms();});
exports.requestHostWithdrawal=onCall(callable,request=>hostPayouts.request(requireAuth(request),request.data||{}));
exports.listHostWithdrawals=onCall(callable,request=>hostPayouts.list(requireAuth(request)));
exports.cancelHostWithdrawal=onCall(callable,request=>hostPayouts.cancel(requireAuth(request),request.data||{}));
const referrals=require('./referrals').createReferrals({db,FieldValue,HttpsError,creditService});
exports.getReferralSummary=onCall(callable,request=>referrals.summary(requireAuth(request)));
exports.applyReferralCode=onCall(callable,request=>referrals.apply(requireAuth(request),request.data||{}));
exports._test={mapError};

const publicIdentity=require('./publicIdentity').createPublicIdentity({db,HttpsError,FieldValue});
exports.findByAmiraId=onCall(callable,request=>publicIdentity.findByAmiraId(requireAuth(request),request.data||{}));
exports.getRelationshipCapability=onCall(callable,request=>publicIdentity.relationship(requireAuth(request),request.data));
exports.getMessageIdentity=onCall(callable,request=>publicIdentity.message(requireAuth(request),request.data));
exports.getCallParticipantIdentities=onCall(callable,request=>publicIdentity.calls(requireAuth(request),request.data));
exports.listOwnedBlockedIdentities=onCall(callable,request=>publicIdentity.blockedProfiles(requireAuth(request),request.data));

exports.sendTextMessage=onCall(callable,(request)=>socialMessaging.sendText(requireAuth(request),request.data));
exports.trackProfileView=onCall(callable,async(request)=>{const uid=requireAuth(request),data=request.data;if(!data||data.context!=='full_profile'||Object.keys(data).some(key=>!['ownerUid','context'].includes(key)))throw new HttpsError('invalid-argument','Invalid profile view request.');return socialMessaging.trackProfileView(uid,data.ownerUid);});
exports.listProfileViews=onCall(callable,async(request)=>{const uid=requireAuth(request);if(request.data&&Object.keys(request.data).length)throw new HttpsError('invalid-argument','Profile view information is private.');return socialMessaging.listProfileViews(uid);});
const socialHub=require('./socialHub').createSocialHub({db,FieldValue,HttpsError});
// Friend notices are best-effort: a notice failure never undoes the friendship.
const announceFriendship=async(a,b,result)=>{if(result?.created){try{await socialHub.notifyFriendship(a,b);}catch(error){console.warn('friendship notice failed',error?.code||error?.message);}}return result;};
exports.syncFriendship=onCall(callable,async(request)=>{const uid=requireAuth(request),targetUid=request.data?.targetUid;return announceFriendship(uid,targetUid,await socialMessaging.syncFriendship(uid,targetUid));});
// Trigger retries and out-of-order deliveries re-read both current follow records.
const {onDocumentWritten}=require('firebase-functions/v2/firestore');
exports.onFollowFriendship=onDocumentWritten({region,document:'users/{uid}/following/{targetUid}',retry:true},async(event)=>{
  try { await announceFriendship(event.params.uid,event.params.targetUid,await socialMessaging.syncFriendship(event.params.uid,event.params.targetUid)); }
  catch(error) { if(!['not-found','permission-denied','invalid-argument'].includes(error.code)) throw error; }
  if(event.data?.after?.exists) await socialHub.notifyFollow(event.params.uid,event.params.targetUid);
});
const storyService=require('./storyDomain').createStoryService({db,HttpsError});
exports.postStory=onCall(callable,async(request)=>{const uid=requireAuth(request),result=await storyService.postStory(uid,request.data);if(result?.posted)try{await hostJourney.fromStory(uid,result.id);}catch(error){console.error('host journey story failed',uid,error.message);}return result;});
exports.deleteStory=onCall(callable,(request)=>storyService.deleteStory(requireAuth(request),request.data));
exports.getMyStories=onCall(callable,(request)=>storyService.myStories(requireAuth(request)));
const {onDocumentCreated}=require('firebase-functions/v2/firestore');
const translation=require('./translationDomain');
const chatTranslator=translation.createChatTranslator({db,FieldValue,translate:translation.googleTranslate({projectId:process.env.GCLOUD_PROJECT||process.env.GCP_PROJECT,getToken:async()=>(await require('firebase-admin/app').applicationDefault().getAccessToken()).access_token})});
// Best effort: a failed translation never blocks or retries the message itself.
exports.translateChatMessage=onDocumentCreated({region,document:'conversations/{conversationId}/messages/{messageId}'},async(event)=>{
  try{await chatTranslator.translateNewMessage(event.params.conversationId,event.params.messageId,event.data?.data());}
  catch(error){console.warn('Chat translation skipped',error?.message||error);}
});
exports.translateChatMessages=onCall(callable,async(request)=>{const uid=requireAuth(request);try{return await chatTranslator.translateForReader(uid,request.data);}catch(error){if(error?.message==='invalid')throw new HttpsError('invalid-argument','Choose messages from your own chat.');throw new HttpsError('unavailable','Translation is unavailable right now.');}});
exports.setChatLanguage=onCall(callable,async(request)=>{const uid=requireAuth(request);try{return await chatTranslator.setChatLanguage(uid,request.data);}catch(_){throw new HttpsError('invalid-argument','Choose a supported language.');}});
exports.listContacts=onCall(callable,(request)=>socialHub.listContacts(requireAuth(request),request.data));
exports.listGiftHistory=onCall(callable,(request)=>socialHub.giftHistory(requireAuth(request),request.data));
exports.getTopGifters=onCall(callable,(request)=>socialHub.topGifters(requireAuth(request)));
exports.requestAccountDeletion=onCall(callable,(request)=>socialHub.requestAccountDeletion(requireAuth(request),request.data));
exports.cancelAccountDeletion=onCall(callable,(request)=>socialHub.cancelAccountDeletion(requireAuth(request)));
exports.getAccountDeletionStatus=onCall(callable,(request)=>socialHub.accountDeletionStatus(requireAuth(request)));

exports.getChatAccess=onCall(callable,(request)=>socialMessaging.getChatAccess(requireAuth(request),request.data?.otherUid));
exports.getGiftCatalog=onCall(callable,request=>giftService.catalog(requireAuth(request),request.data||{}));
exports.sendGift=onCall(callable,request=>giftService.send(requireAuth(request),request.data||{}));
exports.getPublicHostGifts=onCall(callable,request=>{requireAuth(request);return giftService.publicAggregates(request.data?.hostUid);});
exports.getVipState=onCall(callable,request=>vipService.state(requireAuth(request),request.data||{}));
exports.getVipPlans=onCall(callable,request=>vipService.plans(requireAuth(request),request.data||{}));
exports.initializeVipPurchase=onCall(paystackCallable,async request=>{
  const uid=requireAuth(request),attempt=await vipService.initialize(uid,request.data||{}),ref=db.doc(`vipPaymentAttempts/${attempt.reference}`);
  try{
    const checkout=await paystack.initialize({reference:attempt.reference,email:checkoutEmail(request),amountMinor:attempt.amountMinor,currency:attempt.currency,
      callbackUrl:`https://${region}-${process.env.GCLOUD_PROJECT}.cloudfunctions.net/paystackReturn`,metadata:{ownerUid:uid,planId:attempt.planId}});
    await ref.update({provider:'paystack',checkoutUrl:checkout.authorizationUrl,updatedAt:FieldValue.serverTimestamp()});
    return {...attempt,provider:'paystack',checkoutAvailable:true,checkoutUrl:checkout.authorizationUrl};
  }catch(error){await ref.update({status:'failed',failureReason:'checkout_unavailable',updatedAt:FieldValue.serverTimestamp()}).catch(()=>{});console.error('paystack VIP initialize failed',error.message);throw new HttpsError('unavailable','Payment checkout could not be started. Please try again.');}
});
exports.verifyVipPurchase=onCall(paystackCallable,request=>vipService.verify(requireAuth(request),request.data||{},paystack.verify));
exports.authorizeVipContent=onCall(callable,request=>vipService.contentAccess(requireAuth(request),request.data||{}));
exports.authorizePhotoMessage=onCall(callable,request=>vipService.photoAccess(requireAuth(request),request.data||{}));
exports.startQuickMatch=onCall(callable,request=>quickMatchService.start(requireAuth(request),request.data||{}));
exports.getQuickMatchState=onCall(callable,request=>quickMatchService.state(requireAuth(request),request.data||{}));
exports.getQuickMatchOffer=onCall(callable,request=>quickMatchService.offer(requireAuth(request),request.data||{}));
exports.respondToQuickMatch=onCall(callable,request=>quickMatchService.respond(requireAuth(request),request.data||{}));
exports.cancelQuickMatch=onCall(callable,request=>quickMatchService.cancel(requireAuth(request),request.data||{}));
const quickMatchDaily=require('./quickMatchDaily').createQuickMatchDaily({db,FieldValue,HttpsError});
exports.getQuickMatchSummary=onCall(callable,request=>quickMatchDaily.summary(requireAuth(request)));
exports.sendSponsoredCallInvite=onCall(callable,request=>sponsoredInviteService.send(requireAuth(request),request.data||{}));
exports.getSponsoredCallInvites=onCall(callable,request=>sponsoredInviteService.pending(requireAuth(request),request.data||{}));
exports.respondToSponsoredCallInvite=onCall(callable,request=>sponsoredInviteService.respond(requireAuth(request),request.data||{}));
exports.reconcileSponsoredCallInvites=onSchedule({region,schedule:'every 5 minutes'},()=>sponsoredInviteService.reconcile());

const callReviews=require('./callReviews').createCallReviews({db,FieldValue,HttpsError});
exports.getCallReviewStatus=onCall(callable,(request)=>callReviews.status(requireAuth(request),request.data?.callId));
exports.submitCallReview=onCall(callable,(request)=>callReviews.submit(requireAuth(request),request.data));


exports.getMyAmiraLevel=onCall(callable,async(request)=>consumerLevels.snapshot(requireAuth(request)));
exports.claimAmiraLevelMilestone=onCall(callable,async(request)=>consumerLevels.claim(requireAuth(request),request.data));
exports.getConsumerAmiraLevel=onCall(callable,async(request)=>consumerLevels.publicLevel(requireAuth(request),request.data?.consumerUid));

const hostDiscovery=require('./hostDiscovery').createHostDiscovery({db,FieldValue,HttpsError});
exports.getDiscoveryHosts=onCall(callable,async(request)=>hostDiscovery.candidates(requireAuth(request),request.data?.tab));
exports.getPublicHostProfile=onCall(callable,async(request)=>hostDiscovery.profile(requireAuth(request),request.data?.hostId));
exports.setHostLike=onCall(callable,async(request)=>hostDiscovery.setLike(requireAuth(request),request.data));
exports.hideDiscoveryHost=onCall(callable,async(request)=>hostDiscovery.hide(requireAuth(request),request.data?.hostId));
exports.blockAndRemoveSocial=onCall(callable,async(request)=>hostDiscovery.cleanup(requireAuth(request),request.data?.targetUid,true));
// Re-read current blocks so delayed/retried events cannot erase new unblocked follows.
exports.onBlockRemoveSocial=onDocumentWritten({region,document:'users/{uid}/blocked/{blockedUid}',retry:true},async(event)=>{
  await hostDiscovery.cleanup(event.params.uid,event.params.blockedUid);
});

const hostActivity=require('./hostActivity').createHostActivity({db,HttpsError});
exports.getHostActivity=onCall(callable,async(request)=>hostActivity.list(requireAuth(request),request.data));
exports.getPublicConsumerProfile=onCall(callable,async(request)=>hostActivity.consumerProfile(requireAuth(request),request.data?.consumerUid));

const hostConnect=require('./hostConnect').createHostConnect({db,HttpsError});
exports.getHostAvailability=onCall(callable,async request=>hostConnect.availability(requireAuth(request),request.data));
exports.setHostAvailability=onCall(callable,async request=>hostConnect.setAvailability(requireAuth(request),request.data));
exports.getHostConnectConsumers=onCall(callable,async request=>hostConnect.discover(requireAuth(request),request.data));
exports.getHostConnectToday=onCall(callable,async request=>hostConnect.today(requireAuth(request),request.data));
exports.getHostCallRate=onCall(callable,async request=>hostConnect.callRate(requireAuth(request),request.data));
exports.setHostCallRate=onCall(callable,async request=>hostConnect.setCallRate(requireAuth(request),request.data));

const amiraIdentity=require('./amiraIdentity').createAmiraIdentity({db,FieldValue,HttpsError});
exports.ensureAmiraId=onCall(callable,async request=>{const uid=requireAuth(request);if(request.data!==undefined&&(!request.data||typeof request.data!=='object'||Array.isArray(request.data)||Object.keys(request.data).length))throw new HttpsError('invalid-argument','Invalid identity request.');return amiraIdentity.ensure(uid);});

// Invite & Earn: the first verified purchase by an invited Consumer rewards the inviter once.
exports.rewardReferralOnPurchase=onDocumentCreated({region,document:'creditWallets/{uid}/ledger/{entryId}'},async(event)=>{
  if(event.data?.data()?.type!=='recharge')return;
  try{await referrals.onPurchase(event.params.uid);}catch(error){console.error('referral reward failed',event.params.uid,error.message);}
});
// First top-up bonus: the first verified recharge earns extra bonus Credits once.
exports.grantFirstRechargeBonus=onDocumentCreated({region,document:'creditWallets/{uid}/ledger/{entryId}'},async(event)=>{
  const entry=event.data?.data();if(entry?.type!=='recharge')return;
  try{await offers.onRecharge(event.params.uid,entry.credits);}catch(error){console.error('first recharge bonus failed',event.params.uid,error.message);}
});
// Flash sale: the first recharge inside a running sale window earns that sale's bonus once.
exports.grantFlashSaleBonus=onDocumentCreated({region,document:'creditWallets/{uid}/ledger/{entryId}'},async(event)=>{
  const entry=event.data?.data();if(entry?.type!=='recharge')return;
  const atMs=typeof entry.createdAt?.toMillis==='function'?entry.createdAt.toMillis():Date.now();
  try{await offers.onRechargeFlash(event.params.uid,entry.credits,atMs);}catch(error){console.error('flash sale bonus failed',event.params.uid,error.message);}
});

// Bond: how close a member is with a host. Gifts add points in sendGift; paid
// Video Call charges add them here.
const bondService=require('./bondService').createBondService({db,FieldValue,HttpsError});
exports.getHostBond=onCall(callable,(request)=>bondService.get(requireAuth(request),request.data||{}));
exports.bondFromCallCharge=onDocumentCreated({region,document:'creditTransactions/{chargeId}',retry:true},async(event)=>{
  await bondService.applyCallCharge(event.params.chargeId,event.data?.data());
});

// Host Journey: Host Points, levels, daily tasks, streak, weekly medals and the
// first-week quest. Triggers are best effort and safe to retry; a failure never
// touches the call, gift or message that caused it.
const {onDocumentWritten:onJourneyUserWritten}=require('firebase-functions/v2/firestore');
const notifications=require('./notifications').createNotifications({db,FieldValue,HttpsError});
const rewardBudget=require('./rewardBudget').createRewardBudget({db,FieldValue});
const hostJourney=require('./hostJourney').createHostJourney({db,FieldValue,HttpsError,notifications,rewardBudget,random:()=>require('crypto').randomInt(0,1000000)/1000000});
const journeySafely=(label,run)=>async(event)=>{try{await run(event);}catch(error){console.error('host journey '+label+' failed',error.message);throw error;}};
exports.getHostJourney=onCall(callable,(request)=>hostJourney.dashboard(requireAuth(request)));
exports.acknowledgeHostLevelUp=onCall(callable,(request)=>hostJourney.acknowledgeLevelUp(requireAuth(request)));
exports.hostJourneyFromCallCharge=onDocumentCreated({region,document:'creditTransactions/{chargeId}',retry:true},journeySafely('call charge',(event)=>hostJourney.fromCallCharge(event.params.chargeId,event.data?.data())));
exports.hostJourneyFromGift=onDocumentCreated({region,document:'giftTransactions/{giftId}',retry:true},journeySafely('gift',(event)=>hostJourney.fromGift(event.params.giftId,event.data?.data())));
exports.hostJourneyFromCall=onDocumentCreated({region,document:'callHistory/{callId}',retry:true},journeySafely('call',(event)=>hostJourney.fromCallHistory(event.params.callId,event.data?.data())));
exports.hostJourneyFromReview=onDocumentCreated({region,document:'callReviews/{reviewId}',retry:true},journeySafely('review',(event)=>hostJourney.fromReview(event.params.reviewId,event.data?.data())));
exports.hostJourneyFromMessage=onDocumentCreated({region,document:'conversations/{conversationId}/messages/{messageId}',retry:true},journeySafely('message',(event)=>hostJourney.fromMessage(event.params.conversationId,event.params.messageId,event.data?.data())));
exports.hostJourneyFromUser=onJourneyUserWritten({region,document:'users/{uid}'},journeySafely('availability',(event)=>hostJourney.onUserWritten(event.params.uid,event.data?.before?.data(),event.data?.after?.data())));
exports.hostJourneyFromFollow=onDocumentCreated({region,document:'users/{followerUid}/following/{targetUid}',retry:true},journeySafely('follow',(event)=>hostJourney.fromFollow(event.params.followerUid,event.params.targetUid)));
exports.openHostChest=onCall(callable,(request)=>hostJourney.openChest(requireAuth(request),request.data?.kind));
exports.getHostLeague=onCall(callable,(request)=>hostJourney.league(requireAuth(request)));
// Monday 00:30 UTC: league prizes and weekly bonuses. Daily 18:00 UTC: streak and league reminders.
exports.settleHostWeek=onSchedule({region,schedule:'30 0 * * 1',timeZone:'UTC'},()=>hostJourney.settleWeek());
exports.nudgeHosts=onSchedule({region,schedule:'0 18 * * *',timeZone:'UTC'},()=>hostJourney.nudge());

// Notices and phone push, shared by hosts and members. notify() is the one helper
// other server code calls; tokens and mute settings live in pushTokens/{uid}.
exports.registerPushToken=onCall(callable,(request)=>notifications.registerToken(requireAuth(request),request.data||{}));
exports.removePushToken=onCall(callable,(request)=>notifications.removeToken(requireAuth(request),request.data||{}));
exports.getPushPreferences=onCall(callable,(request)=>notifications.preferences(requireAuth(request)));
exports.setPushMuted=onCall(callable,(request)=>notifications.setMuted(requireAuth(request),request.data||{}));

// Member Journey: daily goals, chest, streak, weekly medals and the first-week quest.
// The daily check-in moves the streak itself; everything else arrives through triggers.
const memberJourneySafely=(label,run)=>async(event)=>{try{await run(event);}catch(error){console.error('member journey '+label+' failed',error.message);throw error;}};
exports.getMemberJourney=onCall(callable,(request)=>memberJourney.dashboard(requireAuth(request)));
exports.claimMemberJourneyGift=onCall(callable,(request)=>memberJourney.claimGift(requireAuth(request),request.data||{}));
exports.acknowledgeMemberLevelUp=onCall(callable,(request)=>memberJourney.acknowledgeLevelUp(requireAuth(request)));
exports.memberJourneyFromActivity=onDocumentCreated({region,document:'consumerRewardEvidence/{uid}/events/{eventId}',retry:true},memberJourneySafely('activity',(event)=>memberJourney.fromActivity(event.params.uid,event.params.eventId,event.data?.data())));
exports.memberJourneyFromCall=onDocumentCreated({region,document:'callHistory/{callId}',retry:true},memberJourneySafely('call',(event)=>memberJourney.fromCallHistory(event.params.callId,event.data?.data())));
exports.memberJourneyFromGift=onDocumentCreated({region,document:'giftTransactions/{giftId}',retry:true},memberJourneySafely('gift',(event)=>memberJourney.fromGift(event.params.giftId,event.data?.data())));
exports.memberJourneyFromFollow=onDocumentCreated({region,document:'users/{uid}/following/{targetUid}',retry:true},memberJourneySafely('follow',(event)=>memberJourney.fromFollow(event.params.uid,event.params.targetUid)));
// Daily 18:00 UTC: one reminder for a member streak about to end, or a gift left unopened.
exports.nudgeMembers=onSchedule({region,schedule:'0 18 * * *',timeZone:'UTC',timeoutSeconds:540},()=>memberJourney.nudge(notifications));
