const {createHostPayouts,validGhanaNumber}=require('../hostPayouts');
class HttpsError extends Error { constructor(code,message){super(message);this.code=code;} }
const setup=(pending=200000)=>{
 const data=new Map([['users/h',{hostStatus:{isApproved:true}}],['users/c',{hostStatus:{isApproved:false}}],['hostEarnings/h',{pendingCreditsEquivalent:pending}]]);
 const snap=path=>({exists:data.has(path),data:()=>data.get(path)});
 const db={doc:path=>({path}),runTransaction:async work=>{const writes=[];const tx={get:async ref=>snap(ref.path),
  set:(ref,value,opts)=>writes.push(()=>data.set(ref.path,opts?.merge?{...data.get(ref.path),...value}:value)),
  create:(ref,value)=>writes.push(()=>{if(data.has(ref.path))throw new Error('exists');data.set(ref.path,value);}),
  update:(ref,value)=>writes.push(()=>data.set(ref.path,{...data.get(ref.path),...value})),delete:ref=>writes.push(()=>data.delete(ref.path))};
  const result=await work(tx);writes.forEach(w=>w());return result;}};
 let n=0;const service=createHostPayouts({db,HttpsError,FieldValue:{serverTimestamp:()=>null},createId:()=>`p${++n}`});
 return {data,service};
};
const method={network:'MTN',number:'024 123 4567',accountName:'Esi Mensah'};
test('a request reserves earnings and blocks a second open request',async()=>{
 const {data,service}=setup();
 const result=await service.request('h',{credits:100000,method});
 expect(result).toMatchObject({id:'p1',status:'requested',credits:100000,amountMinor:10000,currency:'GHS',network:'MTN',numberLast4:'4567'});
 expect(data.get('hostEarnings/h')).toMatchObject({pendingCreditsEquivalent:100000,reservedForPayoutCreditsEquivalent:100000});
 await expect(service.request('h',{credits:50000,method})).rejects.toMatchObject({code:'failed-precondition'});
});
test('cannot request more than available, below minimum, or as a Consumer',async()=>{
 const {service}=setup(80000);
 await expect(service.request('h',{credits:100000,method})).rejects.toThrow('more than your available');
 await expect(service.request('h',{credits:10000,method})).rejects.toThrow('minimum');
 await expect(service.request('c',{credits:50000,method})).rejects.toMatchObject({code:'permission-denied'});
 await expect(service.request('h',{credits:50000,method:{...method,number:'12345'}})).rejects.toMatchObject({code:'invalid-argument'});
});
test('cancel returns earnings; paid moves them to paid out exactly once',async()=>{
 const {data,service}=setup();
 await service.request('h',{credits:60000,method});
 await service.cancel('h',{payoutId:'p1'});
 expect(data.get('hostEarnings/h')).toMatchObject({pendingCreditsEquivalent:200000,reservedForPayoutCreditsEquivalent:0});
 await expect(service.cancel('h',{payoutId:'p1'})).rejects.toMatchObject({code:'failed-precondition'});
 await service.request('h',{credits:70000,method});
 await service.markPaid('p2','momo_ref_1');
 expect(await service.markPaid('p2','momo_ref_1')).toMatchObject({idempotent:true});
 expect(data.get('hostEarnings/h')).toMatchObject({pendingCreditsEquivalent:130000,reservedForPayoutCreditsEquivalent:0,paidOutCreditsEquivalent:70000});
 await expect(service.reject('p2')).rejects.toMatchObject({code:'failed-precondition'});
});
test('another Host cannot cancel someone else\'s request',async()=>{
 const {service}=setup();await service.request('h',{credits:60000,method});
 await expect(service.cancel('x',{payoutId:'p1'})).rejects.toMatchObject({code:'permission-denied'});
});
test('Ghana mobile money numbers',()=>{
 expect(validGhanaNumber('0241234567')).toBe(true);
 expect(validGhanaNumber('+233 20 123 4567')).toBe(true);
 expect(validGhanaNumber('0141234567')).toBe(false);
});
