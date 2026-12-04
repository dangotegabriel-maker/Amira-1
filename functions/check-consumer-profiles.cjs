const {initializeApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8080';
process.env.GCLOUD_PROJECT='amira-db680';
initializeApp({projectId:'amira-db680'});
(async()=>{
const db=getFirestore();
for(const uid of ['PiBNeK8MU6HSDepncWssFQ8SLqut','fAUUkmNE0m5rmLcgtq48heoNQUYT']){
const snap=await db.doc('users/'+uid).get();
const p=snap.data()||{};
console.log(JSON.stringify({uid,exists:snap.exists,amiraId:p.amiraId,username:p.username,name:p.name,role:p.role,isProfileComplete:p.isProfileComplete,isDemo:p.isDemo},null,2));
}
})().catch(e=>{console.error(e.message);process.exitCode=1});
