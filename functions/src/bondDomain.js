'use strict';
// Bond: how close one member is with one host. It grows by 1 point for every
// Credit the member spends on that host (Gifts and paid Video Call minutes),
// and unlocks bond Gifts and a badge the host can see. Points never go down.
const BOND_LEVELS=Object.freeze([
 Object.freeze({level:0,name:'New',min:0}),
 Object.freeze({level:1,name:'Fan',min:1}),
 Object.freeze({level:2,name:'Friend',min:300}),
 Object.freeze({level:3,name:'Close friend',min:1000}),
 Object.freeze({level:4,name:'Best friend',min:3000}),
 Object.freeze({level:5,name:'Soulmate',min:8000}),
]);
const MAX_BOND=BOND_LEVELS.length-1;
const points=value=>Number.isSafeInteger(value)&&value>0?value:0;
const bondLevel=value=>{const p=points(value);let level=0;for(const step of BOND_LEVELS)if(p>=step.min)level=step.level;return level;};
const describe=value=>{
 const p=points(value),level=bondLevel(p),next=BOND_LEVELS[level+1]||null;
 return {level,name:BOND_LEVELS[level].name,points:p,...(next?{nextLevel:next.level,nextName:next.name,nextAt:next.min}:{nextLevel:null,nextName:null,nextAt:null})};
};
const pairId=(consumerUid,hostUid)=>`${consumerUid}__${hostUid}`;
const addPoints=(current,{consumerUid,hostUid,credits})=>{
 if(typeof consumerUid!=='string'||!consumerUid||typeof hostUid!=='string'||!hostUid||consumerUid===hostUid)throw new Error('Bond participants are invalid.');
 if(!Number.isSafeInteger(credits)||credits<=0)throw new Error('Bond points must be positive.');
 if(current&&(current.consumerUid!==consumerUid||current.hostUid!==hostUid))throw new Error('Bond identity mismatch.');
 const total=points(current?.points)+credits;if(!Number.isSafeInteger(total))throw new Error('Bond overflow.');
 return {consumerUid,hostUid,points:total,level:bondLevel(total)};
};
module.exports={BOND_LEVELS,MAX_BOND,bondLevel,describe,pairId,addPoints};
