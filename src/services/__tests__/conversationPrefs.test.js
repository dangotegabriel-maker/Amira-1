const {normalizePrefs,sortInbox,visibleAfterClear}=require('../../utils/conversationPrefs');
test('prefs normalise unknown values to safe defaults',()=>{expect(normalizePrefs({pinned:'yes',clearedAtMs:-5,extra:1})).toEqual({pinned:false,muted:false,clearedAtMs:0});});
test('pinned conversations sort first, then newest',()=>{
  const rows=[{id:'a',lastMessageAt:new Date(3)},{id:'b',lastMessageAt:new Date(1)},{id:'c',lastMessageAt:new Date(2)}];
  expect(sortInbox(rows,{b:{pinned:true}}).map(r=>r.id)).toEqual(['b','a','c']);
});
test('clear history hides only messages up to the cutoff and keeps pending ones',()=>{
  const messages=[{id:'old',createdAt:new Date(10)},{id:'edge',createdAt:new Date(20)},{id:'new',createdAt:{toMillis:()=>30}},{id:'pending',createdAt:null}];
  expect(visibleAfterClear(messages,{clearedAtMs:20}).map(m=>m.id)).toEqual(['new','pending']);
  expect(visibleAfterClear(messages,{}).length).toBe(4);
});
