const {createHostConnect}=require('../hostConnect');
const {CALL_RATE_OPTIONS,rateTierFor}=require('../callRates');
class HttpsError extends Error{constructor(code,message){super(message);this.code=code;}}
let docs;
const snap=p=>({exists:docs.has(p),data:()=>docs.get(p)});
const db={doc:p=>({path:p,get:async()=>snap(p)}),runTransaction:async work=>{const writes=[];const r=await work({get:async ref=>snap(ref.path),update:(ref,v)=>writes.push([ref.path,v])});
 for(const [p,v] of writes){const d=structuredClone(docs.get(p));for(const [k,val] of Object.entries(v)){const ks=k.split('.');let o=d;ks.slice(0,-1).forEach(x=>o=o[x]=o[x]||{});o[ks.at(-1)]=val;}docs.set(p,d);}return r;}};
const api=createHostConnect({db,HttpsError});
beforeEach(()=>{docs=new Map([['users/h',{hostStatus:{isApproved:true},hostProfile:{videoRateCredits:2500,rateTier:'ENTRY'}}],['users/c',{hostStatus:{isApproved:false}}]]);});
test('an approved Host reads and changes their per-minute rate to a listed option',async()=>{
 expect(await api.callRate('h',{})).toEqual({ratePerMinute:2500,options:[...CALL_RATE_OPTIONS]});
 await expect(api.setCallRate('h',{ratePerMinute:6000})).resolves.toMatchObject({ratePerMinute:6000});
 expect(docs.get('users/h').hostProfile).toEqual({videoRateCredits:6000,rateTier:'STANDARD'});
 await api.setCallRate('h',{ratePerMinute:10000});expect(docs.get('users/h').hostProfile.rateTier).toBe('PREMIUM');
});
test('unlisted rates, extra fields and non-Hosts are refused',async()=>{
 await expect(api.setCallRate('h',{ratePerMinute:25})).rejects.toMatchObject({code:'invalid-argument'});
 await expect(api.setCallRate('h',{ratePerMinute:2777})).rejects.toMatchObject({code:'invalid-argument'});
 await expect(api.setCallRate('h',{ratePerMinute:3000,uid:'x'})).rejects.toMatchObject({code:'invalid-argument'});
 await expect(api.setCallRate('c',{ratePerMinute:3000})).rejects.toMatchObject({code:'permission-denied'});
 expect(docs.get('users/h').hostProfile.videoRateCredits).toBe(2500);
 expect([1000,4999,5000,9999,10000].map(rateTierFor)).toEqual(['ENTRY','ENTRY','STANDARD','STANDARD','PREMIUM']);
});
