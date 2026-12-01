const {createHostConnect,LIMIT}=require('../hostConnect');
class HttpsError extends Error{constructor(code,message){super(message);this.code=code;}}
let docs;
const snap=p=>({id:p.split('/').at(-1),exists:docs.has(p),data:()=>docs.get(p)});
const db={doc:p=>({get:async()=>snap(p)}),collection:p=>{
 const filters=[];let cap=Infinity;
 const q={where:(field,op,value)=>{expect(op).toBe('==');filters.push([field,value]);return q;},orderBy:field=>{expect(field).toBe('__name__');return q;},limit:n=>{cap=n;return q;},get:async()=>({docs:[...docs.keys()].filter(key=>key.startsWith(p+'/')&&key.split('/').length===p.split('/').length+1).sort().map(snap).filter(s=>filters.every(([key,value])=>s.data()[key]===value)).slice(0,cap)})};
 return q;
}};
const api=createHostConnect({db,HttpsError});
beforeEach(()=>{docs=new Map([['users/owner',{username:'Host',hostStatus:{isApproved:true},isProfileComplete:true}]]);});
test('incomplete profiles cannot exhaust Connect candidate window before complete Consumers',async()=>{
 for(let i=0;i<LIMIT+5;i++)docs.set(`users/a${String(i).padStart(3,'0')}`,{username:'Incomplete',hostStatus:{isApproved:false},isProfileComplete:false});
 docs.set('users/zconsumer',{username:'Consumer',isProfileComplete:true,hostStatus:{isApproved:false}});
 expect((await api.discover('owner',{tab:'For You'})).people.map(p=>p.uid)).toEqual(['zconsumer']);
});
test('query refinement retains approval, demo and bidirectional block exclusions',async()=>{
 for(const uid of ['otherHost','demo','blockedByHost','blockedByConsumer','eligible'])docs.set(`users/${uid}`,{username:uid,isProfileComplete:true,hostStatus:{isApproved:uid==='otherHost'},isDemo:uid==='demo'});
 docs.set('users/owner/blocked/blockedByHost',{});docs.set('users/blockedByConsumer/blocked/owner',{});
 expect((await api.discover('owner',{})).people.map(p=>p.uid)).toEqual(['eligible']);
 docs.get('users/owner').hostStatus.isApproved=false;
 await expect(api.discover('owner',{})).rejects.toMatchObject({code:'permission-denied'});
});
