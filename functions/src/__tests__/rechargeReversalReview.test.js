// Characterization, NOT a corrected cash-refund contract. Keep this boundary
// explicit until the documented transactional correction/policy is implemented.
const {createCreditService}=require('../creditService');
class HttpsError extends Error { constructor(code,message){super(message);this.code=code;} }
const setup=()=>{
 const data=new Map([
  ['users/c',{hostStatus:{isApproved:false},wallet:{creditBalance:100}}],
  ['creditWallets/c',{ownerUid:'c',purchasedCredits:100,bonusCredits:0,legacyCredits:0,unallocatedSpentCredits:0,totalBalance:100,accountingVersion:1}],
  ['paymentAttempts/purchase',{reference:'purchase',ownerUid:'c',status:'succeeded',creditGrant:100}],
  ['consumerLevels/c',{consumerUid:'c',lifetimeQualifyingPurchasedCredits:100}],
  ['consumerLevels/c/qualifyingPurchases/purchase',{consumerUid:'c',purchaseId:'purchase',qualifyingCredits:100,reversedQualifyingCredits:0,reversals:{}}],
 ]);
 const db={doc:path=>({path,id:path.split('/').pop()}),runTransaction:async work=>{
  const writes=[];
  const tx={get:async ref=>({exists:data.has(ref.path),data:()=>data.get(ref.path)}),set:(ref,value)=>writes.push(()=>data.set(ref.path,value)),create:(ref,value)=>writes.push(()=>data.set(ref.path,value)),update:(ref,value)=>writes.push(()=>data.set(ref.path,{...data.get(ref.path),...value}))};
  const result=await work(tx);writes.forEach(write=>write());return result;
 }};
 return {data,service:createCreditService({db,HttpsError,FieldValue:{serverTimestamp:()=>0}})};
};
const request={reference:'purchase',reversalId:'refund',verified:true,credits:100};
test('current reversal keeps both spendable totals unchanged; must not be exposed as a cash refund',async()=>{
 const {data,service}=setup();
 await service.reverse(request);
 expect(data.get('users/c').wallet.creditBalance).toBe(100);
 expect(data.get('creditWallets/c')).toMatchObject({totalBalance:100,purchasedCredits:0,legacyCredits:100});
 expect(data.get('creditWallets/c/ledger/reversal_refund')).toMatchObject({affectsSpendable:false,bucket:'purchased_to_legacy'});
 expect(data.get('consumerLevels/c').lifetimeQualifyingPurchasedCredits).toBe(0);
 const before=JSON.stringify([...data]);
 expect(await service.reverse(request)).toMatchObject({idempotent:true});
 expect(JSON.stringify([...data])).toBe(before);
});
test('unverified or unsupported partial reversal leaves every record untouched',async()=>{
 const {data,service}=setup(),before=JSON.stringify([...data]);
 await expect(service.reverse({...request,verified:false})).rejects.toMatchObject({code:'failed-precondition'});
 await expect(service.reverse({...request,credits:50})).rejects.toMatchObject({code:'failed-precondition'});
 expect(JSON.stringify([...data])).toBe(before);
});
