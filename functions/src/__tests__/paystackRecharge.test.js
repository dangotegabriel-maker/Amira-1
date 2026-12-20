const crypto=require('node:crypto');
const {createCreditService}=require('../creditService');
const {createPaystack}=require('../paystack');
const {DEFAULT_CREDIT_PACKAGES}=require('../creditPackages');
class HttpsError extends Error { constructor(code,message){super(message);this.code=code;} }
const KEY='sk_test_abc123';
const setup=()=>{
 const data=new Map([['users/c',{hostStatus:{isApproved:false},wallet:{creditBalance:20}}]]);
 const snap=path=>({exists:data.has(path),data:()=>data.get(path)});
 const db={doc:path=>({path,id:path.split('/').pop(),get:async()=>snap(path)}),runTransaction:async work=>{
  const writes=[];
  const tx={get:async ref=>snap(ref.path),set:(ref,value,opts)=>writes.push(()=>data.set(ref.path,opts?.merge?{...data.get(ref.path),...value}:value)),create:(ref,value)=>writes.push(()=>data.set(ref.path,value)),update:(ref,value)=>writes.push(()=>{const next={...data.get(ref.path)};for(const [k,v] of Object.entries(value)){if(k.includes('.')){const [a,b]=k.split('.');next[a]={...next[a],[b]:v};}else next[k]=v;}data.set(ref.path,next);})};
  const result=await work(tx);writes.forEach(write=>write());return result;
 }};
 let n=0;
 const service=createCreditService({db,HttpsError,FieldValue:{serverTimestamp:()=>0},packages:DEFAULT_CREDIT_PACKAGES,createReference:()=>`amr_test_${++n}`});
 return {data,service};
};
const paystackWith=(handler)=>{const calls=[];const fetchImpl=async(url,init)=>{calls.push({url,init});const body=handler(url,init);return {ok:true,status:200,json:async()=>body};};return {calls,paystack:createPaystack({secretKey:()=>KEY,fetchImpl})};};

test('lists packages cheapest first without internal fields',()=>{
 const {service}=setup();const list=service.list();
 expect(list[0]).toEqual({id:'ghs_10',credits:10000,amountMinor:1000,currency:'GHS',label:'10,000 Credits'});
 expect(list.map(p=>p.amountMinor)).toEqual([...list.map(p=>p.amountMinor)].sort((a,b)=>a-b));
});

test('checkout, verify and webhook settle credit exactly once',async()=>{
 const {data,service}=setup();
 const attempt=await service.initialize('c',{packageId:'ghs_25'});
 const {paystack,calls}=paystackWith((url)=>url.endsWith('/transaction/initialize')
  ?{status:true,data:{authorization_url:'https://checkout.paystack.com/x',access_code:'x'}}
  :{status:true,data:{status:'success',reference:attempt.reference,id:991,amount:2500,currency:'GHS'}});
 const checkout=await paystack.initialize({reference:attempt.reference,email:'a@b.co',amountMinor:attempt.amountMinor,currency:'GHS'});
 expect(JSON.parse(calls[0].init.body)).toMatchObject({reference:attempt.reference,amount:2500,currency:'GHS',email:'a@b.co'});
 expect(calls[0].init.headers.Authorization).toBe(`Bearer ${KEY}`);
 await service.attachCheckout('c',attempt.reference,{provider:'paystack',...checkout});
 expect(data.get(`paymentAttempts/${attempt.reference}`)).toMatchObject({status:'pending',checkoutUrl:'https://checkout.paystack.com/x'});
 const result=await service.verify('c',{reference:attempt.reference},paystack.verify);
 expect(result).toMatchObject({status:'succeeded',creditedCredits:26000,totalCredits:26020,idempotent:false});
 expect(data.get('users/c').wallet.creditBalance).toBe(26020);
 expect(await service.verifyByReference(attempt.reference,paystack.verify)).toMatchObject({idempotent:true,creditedCredits:26000});
 expect(data.get('users/c').wallet.creditBalance).toBe(26020);
});

test('a paid amount that does not match the package is rejected and not credited',async()=>{
 const {data,service}=setup();
 const attempt=await service.initialize('c',{packageId:'ghs_50'});
 const {paystack}=paystackWith(()=>({status:true,data:{status:'success',reference:attempt.reference,id:5,amount:100,currency:'GHS'}}));
 await expect(service.verify('c',{reference:attempt.reference},paystack.verify)).rejects.toMatchObject({code:'failed-precondition'});
 expect(data.get(`paymentAttempts/${attempt.reference}`).status).toBe('failed');
 expect(data.get('users/c').wallet.creditBalance).toBe(20);
});

test('an abandoned checkout is not credited',async()=>{
 const {data,service}=setup();
 const attempt=await service.initialize('c',{packageId:'ghs_10'});
 const {paystack}=paystackWith(()=>({status:true,data:{status:'abandoned',reference:attempt.reference,id:6,amount:1000,currency:'GHS'}}));
 await expect(service.verify('c',{reference:attempt.reference},paystack.verify)).rejects.toBeTruthy();
 expect(data.get('users/c').wallet.creditBalance).toBe(20);
});

test('another account cannot verify someone else\'s payment',async()=>{
 const {service}=setup();
 const attempt=await service.initialize('c',{packageId:'ghs_10'});
 const {paystack}=paystackWith(()=>({status:true,data:{status:'success',reference:attempt.reference,id:7,amount:1000,currency:'GHS'}}));
 await expect(service.verify('other',{reference:attempt.reference},paystack.verify)).rejects.toMatchObject({code:'permission-denied'});
});

test('failed checkout start marks the attempt failed',async()=>{
 const {data,service}=setup();
 const attempt=await service.initialize('c',{packageId:'ghs_10'});
 await service.attachCheckout('c',attempt.reference,null);
 expect(data.get(`paymentAttempts/${attempt.reference}`)).toMatchObject({status:'failed',failureReason:'checkout_unavailable'});
});

test('webhook signature uses HMAC SHA512 of the raw body with the secret key',()=>{
 const {paystack}=paystackWith(()=>({}));
 const raw=Buffer.from(JSON.stringify({event:'charge.success',data:{reference:'amr_1'}}));
 const good=crypto.createHmac('sha512',KEY).update(raw).digest('hex');
 expect(paystack.validSignature(raw,good)).toBe(true);
 expect(paystack.validSignature(raw,good.replace(/.$/,c=>c==='a'?'b':'a'))).toBe(false);
 expect(paystack.validSignature(raw,undefined)).toBe(false);
});

test('missing or malformed key refuses to call Paystack',async()=>{
 const paystack=createPaystack({secretKey:()=>'',fetchImpl:async()=>{throw new Error('should not call');}});
 await expect(paystack.verify({reference:'amr_1'})).rejects.toThrow('Paystack is not configured.');
});
