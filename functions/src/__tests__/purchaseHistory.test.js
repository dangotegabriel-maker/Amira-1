const {createPurchaseHistory}=require('../purchaseHistory');
class HttpsError extends Error { constructor(code,message){super(message);this.code=code;} }
test('purchases merge Credit and VIP attempts for the owner only, newest first',async()=>{
 const rows={paymentAttempts:[{reference:'amr_1',ownerUid:'u',creditGrant:100,amountMinor:1000,currency:'GHS',status:'succeeded',createdAt:{toMillis:()=>1},checkoutUrl:'x'},{reference:'amr_2',ownerUid:'other',status:'succeeded'}],
  vipPaymentAttempts:[{reference:'vip_1',ownerUid:'u',planId:'vip_7_day',planSnapshot:{durationDays:7},amountMinor:3000,currency:'GHS',status:'weird',createdAt:{toMillis:()=>2}}]};
 const db={collection:name=>({where:(_f,_op,v)=>({limit:()=>({get:async()=>({docs:rows[name].filter(r=>r.ownerUid===v).map(r=>({id:r.reference,data:()=>r}))})})})})};
 const {purchases}=await createPurchaseHistory({db,HttpsError}).list('u');
 expect(purchases).toEqual([
  {reference:'vip_1',product:'vip',credits:0,planId:'vip_7_day',durationDays:7,amountMinor:3000,currency:'GHS',status:'pending',createdAtMs:2},
  {reference:'amr_1',product:'credits',credits:100,planId:null,amountMinor:1000,currency:'GHS',status:'succeeded',createdAtMs:1}]);
 await expect(createPurchaseHistory({db,HttpsError}).list('u',{uid:'x'})).rejects.toMatchObject({code:'invalid-argument'});
});
