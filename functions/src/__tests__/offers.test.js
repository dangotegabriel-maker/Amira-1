const {createOffers,bonusFor,packageBonusPercent}=require('../offers');
const {DEFAULT_CREDIT_PACKAGES}=require('../creditPackages');
const setup=(recharges=[],user={hostStatus:{isApproved:false}})=>{
 const ledger=[...recharges];
 const db={doc:path=>({get:async()=>({exists:Boolean(user),data:()=>user})}),
  collection:()=>({where:(_f,_op,v)=>({limit:n=>({get:async()=>({size:Math.min(n,ledger.filter(e=>e.type===v).length)})})})})};
 const grantBonus=jest.fn(async()=>({idempotent:false}));
 return {ledger,grantBonus,offers:createOffers({db,creditService:{grantBonus}})};
};
test('the first recharge earns a capped one-time bonus',async()=>{
 const {ledger,grantBonus,offers}=setup();
 expect((await offers.status('u')).firstRecharge).toMatchObject({eligible:true,bonusPercent:30});
 ledger.push({type:'recharge'});
 expect(await offers.onRecharge('u',540)).toEqual({granted:true,credits:162});
 expect(grantBonus).toHaveBeenCalledWith('u',{eventId:'first_recharge_u',credits:162,source:'first_recharge'});
 expect((await offers.status('u')).firstRecharge.eligible).toBe(false);
 ledger.push({type:'recharge'});
 expect(await offers.onRecharge('u',540)).toEqual({skipped:true});
 expect(grantBonus).toHaveBeenCalledTimes(1);
});
test('the bonus is capped and Hosts are not offered it',async()=>{
 expect(bonusFor(230000)).toBe(30000);expect(bonusFor(10000)).toBe(3000);
 const {offers}=setup([],{hostStatus:{isApproved:true}});
 expect((await offers.status('h')).firstRecharge.eligible).toBe(false);
});
test('larger packages show how many extra Credits they include',()=>{
 const list=Object.entries(DEFAULT_CREDIT_PACKAGES).map(([id,p])=>({id,...p}));
 expect(packageBonusPercent(list).map(p=>p.bonusPercent)).toEqual([undefined,4,8,12,15]);
});
const {activeFlashSale}=require('../offers');
const flashSetup=({sale,claimed=false,user={hostStatus:{isApproved:false}},now=1000})=>{
 const db={doc:path=>({get:async()=>path==='config/flashSale'?{exists:Boolean(sale),data:()=>sale}:path.includes('/ledger/bonus_flash_')?{exists:claimed,data:()=>({})}:{exists:Boolean(user),data:()=>user}}),
  collection:()=>({where:()=>({limit:()=>({get:async()=>({size:0})})})})};
 const grantBonus=jest.fn(async()=>({idempotent:false}));
 return {grantBonus,offers:createOffers({db,creditService:{grantBonus},now:()=>now})};
};
const SALE={id:'dec',bonusPercent:20,maxBonusCredits:500,startsAt:500,endsAt:2000};
test('a running flash sale is shown to Consumers with its end time',async()=>{
 const {offers}=flashSetup({sale:SALE});
 expect((await offers.status('u')).flashSale).toEqual({bonusPercent:20,maxBonusCredits:500,endsAtMs:2000});
});
test('a flash sale is hidden when ended, not started, invalid, already used, or for Hosts',async()=>{
 expect((await flashSetup({sale:SALE,now:2000}).offers.status('u')).flashSale).toBeNull();
 expect((await flashSetup({sale:SALE,now:100}).offers.status('u')).flashSale).toBeNull();
 expect((await flashSetup({sale:{...SALE,bonusPercent:500}}).offers.status('u')).flashSale).toBeNull();
 expect((await flashSetup({sale:{...SALE,active:false}}).offers.status('u')).flashSale).toBeNull();
 expect((await flashSetup({sale:SALE,claimed:true}).offers.status('u')).flashSale).toBeNull();
 expect((await flashSetup({sale:SALE,user:{hostStatus:{isApproved:true}}}).offers.status('h')).flashSale).toBeNull();
 expect(activeFlashSale(null,1000)).toBeNull();
});
test('a recharge inside the sale window earns a capped bonus once per sale',async()=>{
 const {offers,grantBonus}=flashSetup({sale:SALE});
 expect(await offers.onRechargeFlash('u',5000,1500)).toEqual({granted:true,credits:500});
 expect(grantBonus).toHaveBeenCalledWith('u',{eventId:'flash_dec_u',credits:500,source:'flash_sale'});
 expect(await offers.onRechargeFlash('u',540,2500)).toEqual({skipped:true});
});
