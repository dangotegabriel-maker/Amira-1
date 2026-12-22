'use strict';
// Per-minute video call rates a Host can choose, in Credits (1,000 Credits is
// about GH₵1). Members pay the Host's rate; the Host earns their share of it.
const CALL_RATE_OPTIONS=Object.freeze([1000,1500,2000,2500,3000,4000,5000,6000,7500,8000,10000]);
const DEFAULT_CALL_RATE=2500;
// Discovery's price filter groups Hosts by these bands.
const rateTierFor=rate=>rate>=10000?'PREMIUM':rate>=5000?'STANDARD':'ENTRY';
// Host Journey ranks decide which listed rates a Host can pick: each rank has a
// range, and higher ranks raise the top. Rates above the range show the level
// that unlocks them.
const ratesForLevel=level=>{const J=require('./hostJourneyDomain'),range=J.rateRange(level);
 return {options:CALL_RATE_OPTIONS.filter(r=>r>=range.min&&r<=range.max),
  locked:CALL_RATE_OPTIONS.filter(r=>r>range.max).map(rate=>({rate,level:J.RANKS.find(k=>k.maxRate>=rate).fromLevel})),
  range:{min:range.min,max:range.max},rank:J.rankFor(level).name,level};};
module.exports={CALL_RATE_OPTIONS,DEFAULT_CALL_RATE,rateTierFor,ratesForLevel};
