'use strict';
// Host stories: live for 24 hours, then shown as Moments on the Host profile.
// Stories live in the Host's own user document but are written only here, so a
// client can never extend a story or fake its timestamps.
const {isApprovedHost}=require('./accountRole');
const STORY_TTL_MS=24*60*60*1000;
const ACTIVE_LIMIT=10;
const KEEP_LIMIT=60;
const STORAGE_HOST='https://firebasestorage.googleapis.com/';

const millis=value=>value?.toMillis?.() ?? (value instanceof Date ? value.getTime() : typeof value==='number' ? value : NaN);

// Pure: validate a just-uploaded Storage object belongs to this Host's stories folder.
const validStoryUpload=(uid,{path,uri,type}={})=>{
  if(typeof path!=='string'||!new RegExp(`^users/${uid}/stories/[A-Za-z0-9._-]{1,120}$`).test(path))return false;
  if(!['image','video'].includes(type))return false;
  return typeof uri==='string'&&uri.startsWith(STORAGE_HOST)&&!/\s/.test(uri)&&uri.includes(`/o/${encodeURIComponent(path)}?`);
};

// Pure: split stored stories into live ones and expired ones (Moments), newest first.
const splitStories=(stories,now)=>{
  const items=(Array.isArray(stories)?stories:[]).filter(item=>item&&item.visibility==='public'&&Number.isFinite(millis(item.expiresAt)));
  const sorted=[...items].sort((a,b)=>millis(b.createdAt)-millis(a.createdAt));
  // Stories posted without keeping them as Moments disappear after 24 hours.
  return {live:sorted.filter(item=>millis(item.expiresAt)>now),expired:sorted.filter(item=>millis(item.expiresAt)<=now&&item.keepAsMoment!==false)};
};

const createStoryService=({db,HttpsError,now:clock=()=>Date.now()})=>{
  const fail=(code,message)=>{throw new HttpsError(code,message);};
  const postStory=async(uid,input={})=>{
    if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(key=>!['path','uri','type','keepAsMoment'].includes(key))||('keepAsMoment' in input&&typeof input.keepAsMoment!=='boolean'))fail('invalid-argument','Invalid story.');
    if(!validStoryUpload(uid,input))fail('invalid-argument','Upload the photo or video again, then post it.');
    const ref=db.doc(`users/${uid}`);
    return db.runTransaction(async tx=>{
      const snap=await tx.get(ref);
      if(!snap.exists||!isApprovedHost(snap.data()))fail('permission-denied','Only approved Hosts can post stories.');
      const nowMs=clock(),stories=Array.isArray(snap.data().stories)?snap.data().stories:[];
      if(stories.some(item=>item?.path===input.path))return {posted:false,duplicate:true};
      if(splitStories(stories,nowMs).live.length>=ACTIVE_LIMIT)fail('resource-exhausted',`You can have up to ${ACTIVE_LIMIT} live stories at once.`);
      const id=`s_${nowMs}_${Math.random().toString(36).slice(2,8)}`;
      // keepAsMoment: the Host chooses whether the story stays as a Moment after 24 hours.
      const story={id,uri:input.uri,path:input.path,type:input.type,visibility:'public',keepAsMoment:input.keepAsMoment!==false,createdAt:new Date(nowMs),expiresAt:new Date(nowMs+STORY_TTL_MS)};
      const kept=[story,...[...stories].sort((a,b)=>millis(b?.createdAt)-millis(a?.createdAt))].slice(0,KEEP_LIMIT);
      tx.update(ref,{stories:kept});
      return {posted:true,id,expiresAtMs:nowMs+STORY_TTL_MS};
    });
  };
  const deleteStory=async(uid,input={})=>{
    const id=input?.id;
    if(typeof id!=='string'||!/^[A-Za-z0-9_-]{1,80}$/.test(id))fail('invalid-argument','Invalid story.');
    const ref=db.doc(`users/${uid}`);
    return db.runTransaction(async tx=>{
      const snap=await tx.get(ref);
      if(!snap.exists)fail('not-found','Profile unavailable.');
      const stories=Array.isArray(snap.data().stories)?snap.data().stories:[];
      const next=stories.filter(item=>item?.id!==id);
      if(next.length===stories.length)return {deleted:false};
      tx.update(ref,{stories:next});
      return {deleted:true};
    });
  };
  // The Host's own view: live stories with time left, and Moments.
  const myStories=async uid=>{
    const snap=await db.doc(`users/${uid}`).get();
    if(!snap.exists||!isApprovedHost(snap.data()))fail('permission-denied','Only approved Hosts have stories.');
    const nowMs=clock(),{live,expired}=splitStories(snap.data().stories,nowMs);
    const view=item=>({id:item.id,uri:item.uri,type:item.type,createdAtMs:millis(item.createdAt),expiresAtMs:millis(item.expiresAt)});
    return {live:live.map(view),moments:expired.map(view)};
  };
  return {postStory,deleteStory,myStories};
};

module.exports={createStoryService,splitStories,validStoryUpload,STORY_TTL_MS,ACTIVE_LIMIT};
