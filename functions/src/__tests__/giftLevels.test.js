const {createGiftService}=require('../giftService');
const {createBondService}=require('../bondService');
const {starterGiftConfig,STARTER_GIFTS}=require('../giftCatalog');
const G=require('../giftDomain'),B=require('../bondDomain'),L=require('../levelDomain');
const docs=new Map();let queue=Promise.resolve();
const snap=path=>({exists:docs.has(path),data:()=>docs.has(path)?structuredClone(docs.get(path)):undefined});
const db={doc:path=>({path,id:path.split('/').pop(),get:async()=>snap(path)}),runTransaction:work=>{const run=queue.then(async()=>{const writes=[];const tx={get:async ref=>{if(writes.length)throw Error('Reads before writes');return snap(ref.path);},set:(ref,value,options)=>writes.push([ref.path,value,options]),update:(ref,value)=>writes.push([ref.path,value,{merge:true,update:true}]),create:(ref,value)=>{if(docs.has(ref.path))throw Error('duplicate');writes.push([ref.path,value]);}};const value=await work(tx);for(const [path,data,options] of writes){if(options?.update){const base=structuredClone(docs.get(path)||{});for(const [k,v] of Object.entries(data)){const keys=k.split('.');let o=base;keys.slice(0,-1).forEach(key=>{o[key]=o[key]||{};o=o[key];});o[keys.at(-1)]=v;}docs.set(path,base);}else docs.set(path,options?.merge?{...docs.get(path),...data}:data);}return value;});queue=run.catch(()=>{});return run;}};
const FieldValue={serverTimestamp:()=>Date.now()};class HttpsError extends Error{constructor(code,message,details){super(message);this.code=code;this.details=details;}}
const gifts=createGiftService({db,FieldValue,HttpsError,fallbackConfig:starterGiftConfig}),bonds=createBondService({db,FieldValue,HttpsError});
const fund=(credits)=>{docs.get('users/c').wallet={creditBalance:credits};docs.set('creditWallets/c',{ownerUid:'c',purchasedCredits:credits,bonusCredits:0,legacyCredits:0,unallocatedSpentCredits:0,totalBalance:credits,accountingVersion:1});};
let n=0;const send=giftId=>gifts.send('c',{hostUid:'h',giftId,source:'messages',requestId:`r${++n}`});
beforeEach(()=>{docs.clear();queue=Promise.resolve();docs.set('users/c',{role:'consumer',username:'Kofi'});docs.set('users/h',{role:'host',username:'Esi',hostStatus:{isApproved:true}});docs.set('users/c2',{role:'consumer'});});

test('every starter gift under 40,000 Credits is open to all; bigger gifts need a Level; bond and VIP gifts need neither',()=>{
 for(const g of STARTER_GIFTS){if(g.minBond||g.vipOnly)expect(g.minLevel).toBe(0);else if(g.priceCredits<40000)expect(g.minLevel).toBe(0);else expect(g.minLevel).toBeGreaterThan(0);}
 expect(STARTER_GIFTS.filter(g=>g.vipOnly).map(g=>g.giftId)).toEqual(['kiss','cupcake','sunflower','butterfly','love_letter','perfume','crown']);
 expect(STARTER_GIFTS[0].priceCredits).toBe(1000);expect(STARTER_GIFTS.at(-1).priceCredits).toBe(699900);
 expect(STARTER_GIFTS.filter(g=>g.minBond).map(g=>g.giftId)).toEqual(['fan_heart','love_lock','sweetheart','serenade','forever']);
 expect(()=>G.config({...starterGiftConfig(),gifts:[{...starterGiftConfig().gifts[0],minLevel:11}]})).toThrow();
 expect(G.config({...starterGiftConfig(),gifts:[{...starterGiftConfig().gifts[0],minLevel:undefined,minBond:undefined}]}).gifts.rose).toMatchObject({minLevel:0,minBond:0});
});

test('starter Level thresholds apply when levelConfig is missing',()=>{
 expect(L.progress({lifetimeQualifyingPurchasedCredits:0})).toMatchObject({level:0,nextAt:10000,creditsToNext:10000});
 expect(L.progress({lifetimeQualifyingPurchasedCredits:112000})).toMatchObject({level:3,nextLevel:4,nextAt:150000,creditsToNext:38000});
 expect(L.progress({lifetimeQualifyingPurchasedCredits:10000000})).toMatchObject({level:10,nextLevel:null,creditsToNext:0});
 expect(L.progress({lifetimeQualifyingPurchasedCredits:150},{thresholds:Array.from({length:11},(_,i)=>i*100)}).level).toBe(1);
});

test('catalogue marks locks for this member and shows level and bond progress',async()=>{
 docs.set('consumerLevels/c',{lifetimeQualifyingPurchasedCredits:30000});
 const result=await gifts.catalog('c',{hostUid:'h'});
 expect(result.level).toMatchObject({level:2,nextAt:70000,creditsToNext:40000});expect(result.vip).toBe(false);
 expect(result.bond).toMatchObject({level:0,name:'New',nextAt:1});
 const byId=Object.fromEntries(result.gifts.map(g=>[g.giftId,g]));
 expect(byId.rose.locked).toBeNull();expect(byId.diamond.locked).toBeNull();
 expect(byId.yacht.locked).toEqual({reason:'level_required',requiredLevel:3});
 expect(byId.kiss.locked).toEqual({reason:'vip_required'});
 expect(byId.love_lock.locked).toEqual({reason:'bond_required',requiredBond:2});
 await expect(gifts.catalog('c',{other:1})).rejects.toMatchObject({code:'invalid-argument'});
});

test('a locked gift is refused on the server and nothing is charged',async()=>{
 fund(500000);
 await expect(send('diamond')).rejects.toMatchObject({code:'failed-precondition',details:{reason:'level_required',requiredLevel:2,level:0}});
 await expect(send('love_lock')).rejects.toMatchObject({details:{reason:'bond_required',requiredBond:2}});
 expect(docs.get('creditWallets/c').purchasedCredits).toBe(500000);
});

test('sending gifts grows the bond and unlocks bond gifts with that host only',async()=>{
 fund(500000);docs.set('consumerLevels/c',{lifetimeQualifyingPurchasedCredits:500000});
 const first=await send('kitten');expect(first.bond).toMatchObject({level:1,name:'Fan',points:16600});
 await send('teddy');
 const roseId=`r${n+1}`;const second=await send('rose');expect(second.bond).toMatchObject({level:2,name:'Friend',points:30500});
 expect(docs.get(`hostBonds/${B.pairId('c','h')}`)).toMatchObject({consumerUid:'c',hostUid:'h',points:30500,level:2});
 await expect(send('love_lock')).resolves.toMatchObject({chargedCredits:30000});
 // Retrying the same request never adds points twice.
 await gifts.send('c',{hostUid:'h',giftId:'rose',source:'messages',requestId:roseId});
 expect(docs.get(`hostBonds/${B.pairId('c','h')}`).points).toBe(60500);
});

test('paid call charges add bond points once, and only paid video charges count',async()=>{
 const charge={type:'video_call_increment',consumerId:'c',creatorId:'h',credits:25};
 await bonds.applyCallCharge('call1_1',charge);await bonds.applyCallCharge('call1_1',charge);
 await bonds.applyCallCharge('x',{...charge,type:'refund'});await bonds.applyCallCharge('y',{...charge,credits:0});
 expect(docs.get(`hostBonds/${B.pairId('c','h')}`).points).toBe(25);
});

test('member and host can read their bond; others and blocked pairs cannot',async()=>{
 docs.set(`hostBonds/${B.pairId('c','h')}`,{consumerUid:'c',hostUid:'h',points:120000});
 expect(await bonds.get('c',{otherUid:'h'})).toMatchObject({available:true,level:3,name:'Close friend',nextAt:300000});
 expect(await bonds.get('h',{otherUid:'c'})).toMatchObject({available:true,level:3});
 expect(await bonds.get('c',{otherUid:'c2'})).toEqual({available:false});
 docs.set('users/h/blocked/c',{});expect(await bonds.get('c',{otherUid:'h'})).toEqual({available:false});
 await expect(bonds.get('c',{otherUid:'c'})).rejects.toMatchObject({code:'invalid-argument'});
});

test('chatting grows the bond only on replies, with a daily cap, and resets the cap the next day',()=>{
 const day1=Date.UTC(2026,11,19,10),day2=Date.UTC(2026,11,20,10),pair={consumerUid:'c',hostUid:'h'};
 let state=null;const say=(senderUid,nowMs=day1)=>{const r=B.chatMessage(state,{...pair,senderUid,nowMs});state=r.bond;return r.earned;};
 expect(say('c')).toBe(0);expect(say('c')).toBe(0);expect(say('c')).toBe(0); // talking alone earns nothing
 expect(say('h')).toBe(B.CHAT_POINTS);expect(say('c')).toBe(B.CHAT_POINTS);
 for(let i=0;i<40;i++)say(i%2?'c':'h');
 expect(state.chatPointsToday).toBe(B.CHAT_DAILY_CAP);expect(state.points).toBe(B.CHAT_DAILY_CAP);
 expect(say(state.lastChatSenderUid==='c'?'h':'c',day2)).toBe(B.CHAT_POINTS);
 expect(B.chatMessage({consumerUid:'c',hostUid:'h',points:29800,lastChatSenderUid:'h'},{...pair,senderUid:'c',nowMs:day1}).bond).toMatchObject({points:30100,level:2});
 expect(()=>B.chatMessage(null,{...pair,senderUid:'x',nowMs:day1})).toThrow();
});

test('VIP-only gifts need any active VIP plan instead of a Level; everyone else is refused without a charge',async()=>{
 fund(500000);
 await expect(send('kiss')).rejects.toMatchObject({code:'failed-precondition',details:{reason:'vip_required'}});
 expect(docs.get('creditWallets/c').purchasedCredits).toBe(500000);
 docs.set('vipMemberships/c',{status:'active',planId:'vip_7_day',startsAt:Date.now()-1000,expiresAt:Date.now()+86400000});
 const view=await gifts.catalog('c',{hostUid:'h'});expect(view.vip).toBe(true);
 expect(view.gifts.find(g=>g.giftId==='crown').locked).toBeNull();expect(view.gifts.find(g=>g.giftId==='diamond').locked).toEqual({reason:'level_required',requiredLevel:2});
 await expect(send('crown')).resolves.toMatchObject({chargedCredits:50000});
 docs.set('vipMemberships/c',{status:'active',planId:'vip_7_day',startsAt:Date.now()-2000,expiresAt:Date.now()-1000});
 await expect(send('kiss')).rejects.toMatchObject({details:{reason:'vip_required'}});
 expect(()=>G.config({...starterGiftConfig(),gifts:[{...starterGiftConfig().gifts[0],vipOnly:'yes'}]})).toThrow();
});
