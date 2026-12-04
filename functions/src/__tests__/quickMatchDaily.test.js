const {createQuickMatchDaily}=require('../quickMatchDaily');
class HttpsError extends Error { constructor(code,message){super(message);this.code=code;} }
const NOW=Date.parse('2026-12-02T10:00:00Z'),ts=ms=>({toMillis:()=>ms});
const setup=({reward={},vip=null,user={hostStatus:{isApproved:false}},requests=[]}={})=>{
 const data=new Map([['users/c',user],['consumerRewards/c',reward]]);if(vip)data.set('vipMemberships/c',vip);
 const snap=path=>({exists:data.has(path),data:()=>data.get(path)});
 const db={doc:path=>({path}),
  collection:()=>({orderBy:()=>({limit:()=>({get:async()=>({docs:requests.map(r=>({id:r.requestId,data:()=>r}))})})})}),
  runTransaction:async work=>{const writes=[];const tx={get:async ref=>snap(ref.path),set:(ref,v)=>writes.push(()=>data.set(ref.path,{...data.get(ref.path),...v}))};const r=await work(tx);writes.forEach(w=>w());return r;}};
 let now=NOW;
 return {data,tick:ms=>{now+=ms;},service:createQuickMatchDaily({db,HttpsError,FieldValue:{serverTimestamp:()=>null},clock:()=>now})};
};
test('a free Quick Match is topped up once a day and does not stack',async()=>{
 const {data,tick,service}=setup();
 expect(await service.summary('c')).toMatchObject({available:1,dailyAllowance:1,grantedToday:1,vipActive:false});
 expect(await service.summary('c')).toMatchObject({available:1,grantedToday:0});
 tick(86400000);
 expect(await service.summary('c')).toMatchObject({available:1,grantedToday:0});
 expect(data.get('consumerRewards/c').quickMatchCount).toBe(1);
});
test('VIP members get three, and earned matches above the allowance are kept',async()=>{
 const vip={status:'active',startsAt:ts(NOW-1000),expiresAt:ts(NOW+86400000)};
 expect(await setup({vip}).service.summary('c')).toMatchObject({available:3,dailyAllowance:3,vipActive:true});
 expect(await setup({reward:{quickMatchCount:5}}).service.summary('c')).toMatchObject({available:5,grantedToday:0});
});
test('history lists recent requests and shows the Host only once matched',async()=>{
 const host={uid:'h',username:'Ama'};
 const {service}=setup({requests:[{requestId:'q2',status:'completed',createdAtMs:2,acceptedHostIdentity:host},{requestId:'q1',status:'no_match',createdAtMs:1,acceptedHostIdentity:host}]});
 const {history}=await service.summary('c');
 expect(history).toEqual([{requestId:'q2',status:'completed',createdAtMs:2,host},{requestId:'q1',status:'no_match',createdAtMs:1,host:null}]);
});
test('Hosts cannot use it',async()=>{
 await expect(setup({user:{hostStatus:{isApproved:true}}}).service.summary('c')).rejects.toMatchObject({code:'permission-denied'});
});
