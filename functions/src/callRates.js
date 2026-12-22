'use strict';
// Per-minute video call rates a Host can choose, in Credits (1,000 Credits is
// about GH₵1). Members pay the Host's rate; the Host earns their share of it.
const CALL_RATE_OPTIONS=Object.freeze([1000,1500,2000,2500,3000,4000,5000,6000,8000,10000]);
const DEFAULT_CALL_RATE=2500;
// Discovery's price filter groups Hosts by these bands.
const rateTierFor=rate=>rate>=10000?'PREMIUM':rate>=5000?'STANDARD':'ENTRY';
module.exports={CALL_RATE_OPTIONS,DEFAULT_CALL_RATE,rateTierFor};
