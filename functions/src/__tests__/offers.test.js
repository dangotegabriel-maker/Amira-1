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
 expect(bonusFor(2300)).toBe(300);expect(bonusFor(100)).toBe(30);
 const {offers}=setup([],{hostStatus:{isApproved:true}});
 expect((await offers.status('h')).firstRecharge.eligible).toBe(false);
});
test('larger packages show how many extra Credits they include',()=>{
 const list=Object.entries(DEFAULT_CREDIT_PACKAGES).map(([id,p])=>({id,...p}));
 expect(packageBonusPercent(list).map(p=>p.bonusPercent)).toEqual([undefined,4,8,12,15]);
});
