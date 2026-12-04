'use strict';
const {isApprovedHost, isConsumer} = require('./accountRole');
const {publicPhotos} = require('./hostDiscoveryDomain');
const LIMIT = 30, BLOCK_LIMIT = 50;
// This identity is deliberately smaller than either full-profile projection.
const identity = (uid, p) => ({uid, username: typeof p.username === 'string' ? p.username : '',
  profilePic: publicPhotos(p)[0] || ''});
const SEARCH_WINDOW_MS = 60 * 60 * 1000, SEARCH_LIMIT = 20;
const createPublicIdentity = ({db, HttpsError, FieldValue, clock = () => Date.now()}) => {
  const fail = (code, message) => { throw new HttpsError(code, message); };
  const id = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value);
  const validate = (uid, input, keys) => {
    if (!id(uid)) fail('unauthenticated', 'Sign in required.');
    if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some(k => !keys.includes(k))) fail('invalid-argument', 'Invalid identity request.');
  };
  const profile = async uid => { const snap = await db.doc(`users/${uid}`).get();
    return snap.exists && snap.data().isDemo !== true ? snap.data() : null; };
  const blocked = async (a,b) => (await Promise.all([db.doc(`users/${a}/blocked/${b}`).get(), db.doc(`users/${b}/blocked/${a}`).get()])).some(s => s.exists);
  const pair = async (uid, targetUid) => {
    if (!id(targetUid) || targetUid === uid) fail('invalid-argument', 'Choose another user.');
    const [a,b] = await Promise.all([profile(uid), profile(targetUid)]);
    if (!a || !b) fail('not-found', 'Profile unavailable.');
    return {a,b, supported: (isConsumer(a) && isApprovedHost(b)) || (isApprovedHost(a) && isConsumer(b)), blocked: await blocked(uid,targetUid)};
  };
  const relationship = async (uid, input = {}) => {
    validate(uid,input,['targetUid']); const p = await pair(uid,input.targetUid);
    // Capability only: unsupported or blocked pairs reveal no target identity.
    return {valid: p.supported && !p.blocked};
  };
  const message = async (uid, input = {}) => {
    validate(uid,input,['targetUid']); const targetUid=input.targetUid, p=await pair(uid,targetUid);
    if (p.blocked) fail('permission-denied', 'Interaction unavailable because of a block.');
    const conversation = await db.doc(`conversations/${[uid,targetUid].sort().join('__')}`).get();
    const participants = conversation.data()?.participantIds;
    const historical = conversation.exists && Array.isArray(participants) && participants.length === 2 && participants.includes(uid) && participants.includes(targetUid);
    if (!p.supported && !historical) fail('permission-denied', 'Recipient unavailable.');
    // Header call disclosure uses only the persisted public rate; call creation
    // still resolves pricing and settles the wallet exclusively on the server.
    const host = p.supported && isConsumer(p.a) && isApprovedHost(p.b);
    const rate = p.b.hostProfile?.videoRateCredits;
    return {identity: identity(targetUid,p.b), canInteract:p.supported,
      hostStatus:{isApproved:host},
      ...(host ? {hostProfile:{videoRateCredits:Number.isSafeInteger(rate) && rate>0 ? rate : null}} : {})};
  };
  const call = async (uid, callId) => {
    if (!id(callId)) fail('invalid-argument','Invalid call identifier.');
    let snap=await db.doc(`calls/${callId}`).get(), live=snap.exists;
    if (!live) snap=await db.doc(`callHistory/${callId}`).get();
    const c=snap.data(), participants=c?.participantIds;
    if (!snap.exists || !id(c.callerId) || !id(c.receiverId) || c.callerId===c.receiverId || !Array.isArray(participants) || participants.length!==2 || !participants.includes(c.callerId) || !participants.includes(c.receiverId) || !participants.includes(uid)) fail('permission-denied','Call identity is participant-only.');
    const targetUid=c.callerId===uid?c.receiverId:c.callerId;
    const [a,b]=await Promise.all([profile(uid),profile(targetUid)]);
    if (!a || !b) return {callId,identity:null,canInteract:false};
    // Historical participants may retain tiny identity after role changes/block.
    // A block always disables navigation into a new interaction.
    const isBlocked=await blocked(uid,targetUid);
    const normalIncoming = live && c.status === 'ringing' && c.receiverId === uid
      && !c.source && !isBlocked && isApprovedHost(a) && isConsumer(b);
    let presentation={};
    if(normalIncoming){
      const [vip,account,config]=await Promise.all([db.doc(`vipMemberships/${targetUid}`).get(),db.doc(`consumerLevels/${targetUid}`).get(),db.doc('levelConfig/current').get()]);
      presentation={vipActive:require('./vipDomain').active(vip.data(),b,Date.now()),level:require('./levelDomain').deriveLevel(account.data(),config.data()||require('./levelDomain').DEFAULT_LEVEL_CONFIG)};
    }
    return {callId,identity:{...identity(targetUid,b),...presentation},canInteract:!isBlocked};
  };
  const calls = async (uid,input={}) => {
    validate(uid,input,['callIds']);
    if (!Array.isArray(input.callIds) || input.callIds.length<1 || input.callIds.length>LIMIT || new Set(input.callIds).size!==input.callIds.length) fail('invalid-argument','Choose 1–30 distinct calls.');
    return {participants:await Promise.all(input.callIds.map(callId=>call(uid,callId)))};
  };
  const blockedProfiles = async (uid,input={}) => {
    validate(uid,input,[]); if (!(await profile(uid))) fail('not-found','Account unavailable.');
    // Derive targets only from this owner's blocks. Incoming blockers are private.
    const snapshot=await db.collection(`users/${uid}/blocked`).orderBy('__name__').limit(BLOCK_LIMIT).get();
    const people=(await Promise.all(snapshot.docs.map(async entry=>{
      if (!id(entry.id) || entry.id===uid || entry.data().blockedUid!==entry.id) return null;
      const p=await profile(entry.id); return p?identity(entry.id,p):null;
    }))).filter(Boolean);
    return {people,bounded:true,sourceLimit:BLOCK_LIMIT};
  };
  // Find a Host (or, for a Host, a Consumer) by the Amira ID they shared.
  // Same-role accounts, blocked pairs and unknown IDs all answer the same way,
  // and each account gets a small hourly allowance so IDs cannot be scanned.
  const findByAmiraId = async (uid, input = {}) => {
    validate(uid, input, ['code']);
    const code = String(input.code || '').trim().toUpperCase().replace(/\s+/g, '').replace(/^AMR-?/, 'AMR-').replace(/^(\d{6})$/, 'AMR-$1');
    if (!/^AMR-[0-9]{6}$/.test(code)) fail('invalid-argument', 'Enter an Amira ID like AMR-123456.');
    const now = clock(), limitRef = db.doc(`amiraIdSearches/${uid}`);
    await db.runTransaction(async tx => {
      const snap = await tx.get(limitRef), prior = snap.exists ? snap.data() : null;
      const fresh = !prior || now - Number(prior.windowStartMs || 0) >= SEARCH_WINDOW_MS;
      const count = fresh ? 0 : Number(prior.count || 0);
      if (count >= SEARCH_LIMIT) fail('resource-exhausted', 'Too many searches. Try again in an hour.');
      tx.set(limitRef, {windowStartMs: fresh ? now : prior.windowStartMs, count: count + 1, updatedAt: FieldValue ? FieldValue.serverTimestamp() : null});
    });
    const notFound = () => fail('not-found', 'No one with that Amira ID can be shown.');
    const owner = await db.doc(`amiraIds/${code}`).get();
    const targetUid = owner.exists ? owner.data().uid : null;
    if (!id(targetUid) || targetUid === uid) notFound();
    const [a, b] = await Promise.all([profile(uid), profile(targetUid)]);
    if (!a || !b) notFound();
    const supported = (isConsumer(a) && isApprovedHost(b)) || (isApprovedHost(a) && isConsumer(b));
    if (!supported || await blocked(uid, targetUid)) notFound();
    return {code, person: {...identity(targetUid, b), isHost: isApprovedHost(b)}};
  };
  return {relationship,message,calls,blockedProfiles,findByAmiraId};
};
module.exports={createPublicIdentity,identity,LIMIT,BLOCK_LIMIT};
