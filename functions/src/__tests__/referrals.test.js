const {createReferrals}=require('../referrals');
class HttpsError extends Error { constructor(code,message){super(message);this.code=code;} }
const NOW=Date.parse('2026-12-02T10:00:00Z'),ts=ms=>({toMillis:()=>ms});
const setup=()=>{
 const data=new Map([
  ['users/new',{hostStatus:{isApproved:false},createdAt:ts(NOW-86400000)}],
  ['users/old',{hostStatus:{isApproved:false},createdAt:ts(NOW-30*86400000)}],
  ['users/friend',{hostStatus:{isApproved:false},amiraId:'AMR-111111',createdAt:ts(NOW-90*86400000)}],
  ['users/host',{hostStatus:{isApproved:true},amiraId:'AMR-222222'}],
  ['amiraIds/AMR-111111',{uid:'friend'}],['amiraIds/AMR-222222',{uid:'host'}],['amiraIds/AMR-333333',{uid:'new'}],
 ]);
 const snap=path=>({exists:data.has(path),data:()=>data.get(path)});
 const db={doc:path=>({path,get:async()=>snap(path),update:async v=>data.set(path,{...data.get(path),...v})}),
  collection:name=>({where:(f,_op,v)=>({limit:()=>({get:async()=>{const docs=[...data].filter(([k,d])=>k.startsWith(name+'/')&&d[f]===v).map(([k,d])=>({id:k,data:()=>d}));return {size:docs.length,docs};}})})}),
  runTransaction:async work=>{const writes=[];const tx={get:async ref=>snap(ref.path),create:(ref,v)=>writes.push(()=>data.set(ref.path,v))};const r=await work(tx);writes.forEach(w=>w());return r;}};
 const grantBonus=jest.fn(async()=>({idempotent:false}));
 return {data,grantBonus,service:createReferrals({db,HttpsError,FieldValue:{serverTimestamp:()=>null},creditService:{grantBonus},clock:()=>NOW})};
};
test('a new member links a friend, and the friend is rewarded once on first purchase',async()=>{
 const {data,grantBonus,service}=setup();
 expect(await service.apply('new',{code:'amr-111111'})).toMatchObject({status:'pending',rewardCredits:5000});
 await expect(service.apply('new',{code:'AMR-111111'})).rejects.toMatchObject({code:'already-exists'});
 await service.onPurchase('new');await service.onPurchase('new');
 expect(grantBonus).toHaveBeenCalledTimes(1);
 expect(grantBonus).toHaveBeenCalledWith('friend',{eventId:'referral_new',credits:5000,source:'referral'});
 expect(data.get('referrals/new').status).toBe('rewarded');
 expect(await service.summary('friend')).toMatchObject({code:'AMR-111111',invited:1,rewarded:1,earnedCredits:5000,canEnterCode:false});
});
test('codes are refused after the first week, for your own ID, or unknown IDs',async()=>{
 const {service}=setup();
 await expect(service.apply('old',{code:'AMR-111111'})).rejects.toMatchObject({code:'failed-precondition'});
 await expect(service.apply('new',{code:'AMR-333333'})).rejects.toMatchObject({code:'invalid-argument'});
 await expect(service.apply('new',{code:'AMR-999999'})).rejects.toMatchObject({code:'not-found'});
 await expect(service.apply('new',{code:'hello'})).rejects.toMatchObject({code:'invalid-argument'});
});
test('a Host inviter is recorded but gets no Credits',async()=>{
 const {data,grantBonus,service}=setup();
 await service.apply('new',{code:'AMR-222222'});await service.onPurchase('new');
 expect(grantBonus).not.toHaveBeenCalled();expect(data.get('referrals/new').status).toBe('not_eligible');
});
test('purchases by members who were not invited do nothing',async()=>{
 const {grantBonus,service}=setup();expect(await service.onPurchase('old')).toEqual({skipped:true});expect(grantBonus).not.toHaveBeenCalled();
});
