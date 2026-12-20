const {languageFor,createChatTranslator,googleTranslate,LANGUAGES}=require('../translationDomain');
let docs;
const db={doc:path=>({path,get:async()=>({exists:docs.has(path),data:()=>docs.get(path)}),set:async(value,opts)=>docs.set(path,opts?.merge?{...docs.get(path),...value}:value)})};
const FieldValue={serverTimestamp:()=>'now'};
const fake=jest.fn(async(text,target)=>text==='Bonjour'?{text:'Hello',from:'fr'}:text==='Écris-moi sur une autre appli'?{text:'Write to me on another app',from:'fr'}:{text,from:target});
const t=createChatTranslator({db,FieldValue,translate:fake});
beforeEach(()=>{fake.mockClear();docs=new Map([['users/h1',{countryCode:'GH'}],['users/c1',{countryCode:'CI'}],['users/c2',{countryCode:'GH',autoTranslate:false}]]);});
test('language comes from the chosen setting, else the registered country, else English',()=>{
 expect(languageFor({countryCode:'CI'})).toBe('fr');expect(languageFor({countryCode:'GH'})).toBe('en');expect(languageFor({countryCode:'ZZ'})).toBe('en');
 expect(languageFor({countryCode:'CI',chatLanguage:'en'})).toBe('en');expect(languageFor({chatLanguage:'xx',countryCode:'EG'})).toBe('ar');
 expect(LANGUAGES.length).toBeGreaterThan(20);
});
test('incoming message is translated into the receiver language and saved on the message',async()=>{
 docs.set('conversations/c1__h1/messages/m1',{text:'Bonjour',type:'text',senderId:'c1',receiverId:'h1'});
 expect(await t.translateNewMessage('c1__h1','m1',docs.get('conversations/c1__h1/messages/m1'))).toEqual({translated:true,lang:'en'});
 expect(fake).toHaveBeenCalledWith('Bonjour','en');
 expect(docs.get('conversations/c1__h1/messages/m1').translation).toEqual({lang:'en',from:'fr',text:'Hello'});
});
test('same language, opted-out receivers and system messages are left alone',async()=>{
 expect((await t.translateNewMessage('c','m2',{text:'Hello',type:'text',senderId:'c1',receiverId:'h1'})).reason).toBe('same-language');
 expect(docs.get('conversations/c/messages/m2').translation).toEqual({lang:'en',same:true});
 expect((await t.translateNewMessage('c','m3',{text:'Bonjour',type:'text',senderId:'h1',receiverId:'c2'})).reason).toBe('off');
 expect((await t.translateNewMessage('c','m4',{text:'Friends',type:'friendship_created'})).reason).toBe('not-applicable');
 expect(fake).toHaveBeenCalledTimes(1);
});
test('off-app requests in another language are flagged after translation',async()=>{
 await t.translateNewMessage('c1__h1','m5',{text:'Écris-moi sur une autre appli',type:'text',senderId:'c1',receiverId:'h1'});
 expect(docs.get('safetyFlags/m5')).toMatchObject({kind:'contact',viaTranslation:true,senderId:'c1'});
});
test('chat language setting accepts only supported values',async()=>{
 await t.setChatLanguage('c1',{language:'en',autoTranslate:false});
 expect(docs.get('users/c1')).toMatchObject({chatLanguage:'en',autoTranslate:false,countryCode:'CI'});
 await expect(t.setChatLanguage('c1',{language:'klingon'})).rejects.toThrow();
 await expect(t.setChatLanguage('c1',{role:'host'})).rejects.toThrow();
});
test('Google client sends the text and reads the detected language',async()=>{
 const fetchImpl=jest.fn(async()=>({ok:true,json:async()=>({translations:[{translatedText:'Hello',detectedLanguageCode:'fr'}]})}));
 const translate=googleTranslate({projectId:'p',getToken:async()=>'tok',fetchImpl});
 expect(await translate('Bonjour','en')).toEqual({text:'Hello',from:'fr'});
 const [url,options]=fetchImpl.mock.calls[0];
 expect(url).toBe('https://translation.googleapis.com/v3/projects/p:translateText');
 expect(JSON.parse(options.body)).toEqual({contents:['Bonjour'],targetLanguageCode:'en',mimeType:'text/plain'});
 expect(options.headers.Authorization).toBe('Bearer tok');
});

test('turning translation back on fills in recent incoming messages for the reader only',async()=>{
 docs.set('conversations/c1__h1/messages/a',{text:'Bonjour',type:'text',senderId:'c1',receiverId:'h1'});
 docs.set('conversations/c1__h1/messages/b',{text:'Bonjour',type:'text',senderId:'h1',receiverId:'c1'});
 docs.set('conversations/c1__h1/messages/c',{text:'Hello',type:'text',senderId:'c1',receiverId:'h1',translation:{lang:'en',same:true}});
 expect(await t.translateForReader('h1',{conversationId:'c1__h1',messageIds:['a','b','c','missing']})).toEqual({translated:1,lang:'en'});
 expect(docs.get('conversations/c1__h1/messages/a').translation).toEqual({lang:'en',from:'fr',text:'Hello'});
 expect(docs.get('conversations/c1__h1/messages/b').translation).toBeUndefined();
 expect(fake).toHaveBeenCalledTimes(1);
 await expect(t.translateForReader('x9',{conversationId:'c1__h1',messageIds:['a']})).rejects.toThrow('invalid');
 await expect(t.translateForReader('h1',{conversationId:'c1__h1',messageIds:Array.from({length:21},(_,i)=>`m${i}`)})).rejects.toThrow('invalid');
});
