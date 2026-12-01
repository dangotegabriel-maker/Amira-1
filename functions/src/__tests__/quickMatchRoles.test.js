const { createQuickMatchService } = require('../quickMatchService');
const { indexes } = require('../../../firestore.indexes.json');

class HttpsError extends Error { constructor(code,message){super(message);this.code=code;} }
const setup = actor => {
  const records = new Map([
    ['users/c',actor],['consumerRewards/c',{quickMatchCount:1}],
    ['users/h',{role:'consumer',hostStatus:{isApproved:true,availability:'online'}}],
    ['users/pending',{role:'host',hostStatus:{isApproved:false,availability:'online'}}],
  ]);
  const snapshot = path => ({id:path.split('/').pop(),exists:records.has(path),data:()=>records.get(path)});
  const filters=[];
  const query={where:(...args)=>{filters.push(args);return query;},limit:()=>query,get:async()=>({docs:[...records.keys()].filter(p=>p.startsWith('users/')).filter(p=>filters.every(([field,,value])=>field.split('.').reduce((v,k)=>v?.[k],records.get(p))===value)).map(snapshot)})};
  const db={doc:path=>({path}),collection:()=>query,runTransaction:async work=>{
    const writes=[];
    const tx={get:async ref=>snapshot(ref.path),create:(ref,data)=>writes.push(()=>records.set(ref.path,data)),set:(ref,data)=>writes.push(()=>records.set(ref.path,data)),update:(ref,data)=>writes.push(()=>records.set(ref.path,{...records.get(ref.path),...data}))};
    const result=await work(tx);writes.forEach(write=>write());return result;
  }};
  return {records,filters,api:createQuickMatchService({db,HttpsError,FieldValue:{serverTimestamp:()=>0},clock:()=>0})};
};
const input={requestId:'request_123',termsVersion:'automatic-paid-v3'};
test('Host offer query has a matching collection-group index', async () => {
  const filters = [];
  const query = {
    where: jest.fn((...args) => { filters.push(args); return query; }),
    limit: jest.fn(() => query),
    get: jest.fn(async () => ({ empty: true })),
  };
  const db = { collectionGroup: jest.fn(() => query) };
  const api = createQuickMatchService({ db, HttpsError, FieldValue: {}, clock: () => 0 });
  await expect(api.offer('synthetic-host')).resolves.toMatchObject({ offer: null });
  expect(db.collectionGroup).toHaveBeenCalledWith('requests');
  expect(filters).toEqual([['offeredHostId', '==', 'synthetic-host'], ['status', '==', 'offering']]);
  expect(query.limit).toHaveBeenCalledWith(1);
  expect(indexes).toContainEqual({
    collectionGroup: db.collectionGroup.mock.calls[0][0],
    queryScope: 'COLLECTION_GROUP',
    fields: filters.map(([fieldPath]) => ({ fieldPath, order: 'ASCENDING' })),
  });
});
test('actual candidate query discovers an approved Host with a legacy Consumer role',async()=>{
  const {api,records,filters}=setup({role:'consumer',hostStatus:{isApproved:false}});
  const result=await api.start('c',input);
  expect(result.status).toBe('offering');
  expect(records.get('quickMatchActive/c').offeredHostId).toBe('h');
  expect(records.get('consumerRewards/c')).toMatchObject({quickMatchCount:1,quickMatchReserved:1});
  expect(filters).not.toContainEqual(['role','==','host']);
  expect(indexes).toContainEqual({collectionGroup:'users',queryScope:'COLLECTION',fields:filters.map(([fieldPath])=>({fieldPath,order:'ASCENDING'}))});
});
test('approved Host with Consumer role cannot reserve Consumer matching rewards',async()=>{
  const {api,records}=setup({role:'consumer',hostStatus:{isApproved:true,availability:'online'}});
  await expect(api.start('c',input)).rejects.toMatchObject({code:'permission-denied'});
  expect(records.get('consumerRewards/c')).toEqual({quickMatchCount:1});
  expect(records.has('quickMatchActive/c')).toBe(false);
});
test('unapproved legacy Host remains a Consumer without gaining Host candidate privileges',async()=>{
  const {api,records}=setup({role:'host',hostStatus:{isApproved:false,availability:'online'}});
  expect((await api.start('c',input)).status).toBe('offering');
  expect(records.get('quickMatchActive/c').candidateIds).toEqual(['h']);
});
