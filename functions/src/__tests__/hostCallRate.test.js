const {createHostConnect}=require('../hostConnect');
const {CALL_RATE_OPTIONS,rateTierFor}=require('../callRates');
class HttpsError extends Error{constructor(code,message){super(message);this.code=code;}}
let docs;
const snap=p=>({exists:docs.has(p),data:()=>docs.get(p)});
const db={doc:p=>({path:p,get:async()=>snap(p)}),runTransaction:async work=>{const writes=[];const r=await work({get:async ref=>snap(ref.path),update:(ref,v)=>writes.push([ref.path,v])});
 for(const [p,v] of writes){const d=structuredClone(docs.get(p));for(const [k,val] of Object.entries(v)){const ks=k.split('.');let o=d;ks.slice(0,-1).forEach(x=>o=o[x]=o[x]||{});o[ks.at(-1)]=val;}docs.set(p,d);}return r;}};
const api=createHostConnect({db,HttpsError});
beforeEach(()=>{docs=new Map([['users/h',{hostStatus:{isApproved:true},hostProfile:{videoRateCredits:2500,rateTier:'ENTRY'}}],['users/c',{hostStatus:{isApproved:false}}]]);});
test('an approved Host reads their rate and the rates their rank allows',async()=>{
 const view=await api.callRate('h',{});
 expect(view).toMatchObject({ratePerMinute:2500,options:[1000,1500,2000,2500],range:{min:1000,max:2500},rank:'Rising',level:1});
 expect(view.locked.find(x=>x.rate===5000)).toEqual({rate:5000,level:4});
 expect(view.locked.find(x=>x.rate===10000)).toEqual({rate:10000,level:10});
 await expect(api.setCallRate('h',{ratePerMinute:1500})).resolves.toMatchObject({ratePerMinute:1500});
 expect(docs.get('users/h').hostProfile).toEqual({videoRateCredits:1500,rateTier:'ENTRY'});
});
test('higher rates unlock with level; Icon hosts reach 10,000',async()=>{
 await expect(api.setCallRate('h',{ratePerMinute:6000})).rejects.toThrow('Reach Level 7');
 docs.set('hostJourney/h',{hp:1600});
 await expect(api.setCallRate('h',{ratePerMinute:5000})).resolves.toMatchObject({ratePerMinute:5000});
 await expect(api.setCallRate('h',{ratePerMinute:1000})).rejects.toThrow('listed rates');
 docs.set('hostJourney/h',{hp:40000});
 await api.setCallRate('h',{ratePerMinute:10000});expect(docs.get('users/h').hostProfile).toEqual({videoRateCredits:10000,rateTier:'PREMIUM'});
});
test('unlisted rates, extra fields and non-Hosts are refused',async()=>{
 await expect(api.setCallRate('h',{ratePerMinute:25})).rejects.toMatchObject({code:'invalid-argument'});
 await expect(api.setCallRate('h',{ratePerMinute:2777})).rejects.toMatchObject({code:'invalid-argument'});
 await expect(api.setCallRate('h',{ratePerMinute:2000,uid:'x'})).rejects.toMatchObject({code:'invalid-argument'});
 await expect(api.setCallRate('c',{ratePerMinute:2000})).rejects.toMatchObject({code:'permission-denied'});
 expect(docs.get('users/h').hostProfile.videoRateCredits).toBe(2500);
 expect([1000,4999,5000,9999,10000].map(rateTierFor)).toEqual(['ENTRY','ENTRY','STANDARD','STANDARD','PREMIUM']);
});
