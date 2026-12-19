'use strict';
const B=require('./bondDomain');
const {isConsumer,isApprovedHost}=require('./accountRole');
const ID=/^[A-Za-z0-9_-]{1,128}$/;
const createBondService=({db,FieldValue,HttpsError})=>{
 const fail=(code,message)=>{throw new HttpsError(code,message);};
 // Either side of the pair can read the bond: the member sees how close they
 // are, and the host sees which members are their closest fans.
 const get=async(uid,input={})=>{
  if(!uid)fail('unauthenticated','Sign in required.');
  const otherUid=input?.otherUid;if(typeof otherUid!=='string'||!ID.test(otherUid)||otherUid===uid)fail('invalid-argument','Invalid bond request.');
  const [me,other,left,right]=await Promise.all([db.doc(`users/${uid}`).get(),db.doc(`users/${otherUid}`).get(),db.doc(`users/${uid}/blocked/${otherUid}`).get(),db.doc(`users/${otherUid}/blocked/${uid}`).get()]);
  if(!me.exists||!other.exists||left.exists||right.exists)return {available:false};
  let consumerUid,hostUid;
  if(isConsumer(me.data())&&isApprovedHost(other.data())){consumerUid=uid;hostUid=otherUid;}
  else if(isApprovedHost(me.data())&&isConsumer(other.data())){consumerUid=otherUid;hostUid=uid;}
  else return {available:false};
  const bond=await db.doc(`hostBonds/${B.pairId(consumerUid,hostUid)}`).get();
  return {available:true,...B.describe(bond.data()?.points)};
 };
 // Paid Video Call minutes also grow the bond. Each charge is applied once,
 // even when the trigger is delivered more than once.
 const applyCallCharge=async(chargeId,charge)=>{
  if(charge?.type!=='video_call_increment')return {applied:false};
  const consumerUid=charge.consumerId,hostUid=charge.creatorId,credits=charge.credits;
  if(typeof consumerUid!=='string'||!ID.test(consumerUid)||typeof hostUid!=='string'||!ID.test(hostUid)||!Number.isSafeInteger(credits)||credits<=0)return {applied:false};
  const bondRef=db.doc(`hostBonds/${B.pairId(consumerUid,hostUid)}`),markerRef=db.doc(`hostBonds/${B.pairId(consumerUid,hostUid)}/applied/${chargeId}`);
  return db.runTransaction(async tx=>{
   const [bond,marker]=await Promise.all([tx.get(bondRef),tx.get(markerRef)]);
   if(marker.exists)return {applied:false,idempotent:true};
   const next=B.addPoints(bond.exists?bond.data():null,{consumerUid,hostUid,credits}),at=FieldValue.serverTimestamp();
   tx.set(bondRef,{...next,updatedAt:at},{merge:true});
   tx.create(markerRef,{credits,source:'video_call',createdAt:at});
   return {applied:true,points:next.points};
  });
 };
 return {get,applyCallCharge};
};
module.exports={createBondService};
