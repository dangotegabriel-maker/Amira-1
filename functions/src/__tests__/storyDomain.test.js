const {createStoryService,splitStories,validStoryUpload,STORY_TTL_MS}=require('../storyDomain');
const {projectHost}=require('../hostDiscoveryDomain');
class HttpsError extends Error{constructor(code,message){super(message);this.code=code;}}
let docs,nowMs;
const snap=path=>({exists:docs.has(path),data:()=>docs.get(path)});
const db={doc:path=>({path,get:async()=>snap(path)}),runTransaction:async fn=>fn({get:async ref=>snap(ref.path),update:(ref,value)=>docs.set(ref.path,{...docs.get(ref.path),...value})})};
const svc=createStoryService({db,HttpsError,now:()=>nowMs});
const path='users/h1/stories/a1.jpg';
const upload={path,type:'image',uri:`https://firebasestorage.googleapis.com/v0/b/x/o/${encodeURIComponent(path)}?alt=media&token=t`};
beforeEach(()=>{nowMs=Date.parse('2026-12-01T10:00:00Z');docs=new Map([['users/h1',{username:'Esi',hostStatus:{isApproved:true}}],['users/c1',{username:'Kofi',hostStatus:{isApproved:false}}]]);});
test('only uploads in the Host own stories folder are accepted',()=>{
 expect(validStoryUpload('h1',upload)).toBe(true);
 expect(validStoryUpload('h2',upload)).toBe(false);
 expect(validStoryUpload('h1',{...upload,uri:'https://evil.example/x'})).toBe(false);
 expect(validStoryUpload('h1',{...upload,type:'gif'})).toBe(false);
});
test('approved Host posts a story that lives 24 hours then becomes a Moment',async()=>{
 expect(await svc.postStory('h1',upload)).toMatchObject({posted:true,expiresAtMs:nowMs+STORY_TTL_MS});
 expect(await svc.postStory('h1',upload)).toEqual({posted:false,duplicate:true});
 let mine=await svc.myStories('h1');expect(mine.live).toHaveLength(1);expect(mine.moments).toHaveLength(0);
 let pub=projectHost('h1',docs.get('users/h1'),{},nowMs+1000);expect(pub.hasActiveStory).toBe(true);expect(pub.stories[0].uri).toBe(upload.uri);expect(pub.moments).toHaveLength(0);
 nowMs+=STORY_TTL_MS+1;
 mine=await svc.myStories('h1');expect(mine.live).toHaveLength(0);expect(mine.moments.map(item=>item.uri)).toEqual([upload.uri]);
 pub=projectHost('h1',docs.get('users/h1'),{},nowMs);expect(pub.hasActiveStory).toBe(false);expect(pub.moments.map(item=>item.uri)).toEqual([upload.uri]);
 expect(JSON.stringify(pub)).not.toContain('users/h1/stories');
});
test('consumers cannot post and stories can be deleted by their owner',async()=>{
 const c={...upload,path:'users/c1/stories/a.jpg',uri:`https://firebasestorage.googleapis.com/v0/b/x/o/${encodeURIComponent('users/c1/stories/a.jpg')}?alt=media`};
 await expect(svc.postStory('c1',c)).rejects.toMatchObject({code:'permission-denied'});
 const {id}=await svc.postStory('h1',upload);
 expect(await svc.deleteStory('h1',{id})).toEqual({deleted:true});
 expect(docs.get('users/h1').stories).toHaveLength(0);
 await expect(svc.postStory('h1',{...upload,extra:1})).rejects.toMatchObject({code:'invalid-argument'});
});
test('live story limit',async()=>{
 for(let i=0;i<10;i++){const p=`users/h1/stories/f${i}.jpg`;await svc.postStory('h1',{path:p,type:'image',uri:`https://firebasestorage.googleapis.com/v0/b/x/o/${encodeURIComponent(p)}?alt=media`});nowMs+=1;}
 const p='users/h1/stories/f10.jpg';
 await expect(svc.postStory('h1',{path:p,type:'image',uri:`https://firebasestorage.googleapis.com/v0/b/x/o/${encodeURIComponent(p)}?alt=media`})).rejects.toMatchObject({code:'resource-exhausted'});
 expect(splitStories(docs.get('users/h1').stories,nowMs).live).toHaveLength(10);
});
