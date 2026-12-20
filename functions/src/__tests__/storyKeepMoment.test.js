const {splitStories}=require('../storyDomain');
test('stories posted for 24 hours only do not become Moments',()=>{
 const now=Date.now(),old={visibility:'public',createdAt:new Date(now-2e8),expiresAt:new Date(now-1e8)};
 const {expired}=splitStories([{...old,id:'keep'},{...old,id:'gone',keepAsMoment:false}],now);
 expect(expired.map(item=>item.id)).toEqual(['keep']);
});
