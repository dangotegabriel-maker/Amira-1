'use strict';
// Automatic chat translation. Each person reads incoming messages in their
// chosen language, defaulting to the main language of their registered country.
const {offPlatformRisk}=require('./offPlatformDomain');

const LANGUAGES=Object.freeze([
  ['en','English'],['fr','French'],['ar','Arabic'],['es','Spanish'],['pt','Portuguese'],['de','German'],['it','Italian'],
  ['ru','Russian'],['tr','Turkish'],['hi','Hindi'],['ur','Urdu'],['bn','Bengali'],['id','Indonesian'],['ms','Malay'],
  ['tl','Filipino'],['vi','Vietnamese'],['th','Thai'],['zh','Chinese'],['ja','Japanese'],['ko','Korean'],['fa','Persian'],
  ['sw','Swahili'],['ha','Hausa'],['yo','Yoruba'],['am','Amharic'],['nl','Dutch'],['pl','Polish'],['uk','Ukrainian'],
].map(([code,name])=>({code,name})));
const CODES=new Set(LANGUAGES.map(item=>item.code));

// Main language by registered country; anywhere else falls back to English.
const COUNTRY_LANGUAGE=Object.freeze({
  GH:'en',NG:'en',KE:'en',UG:'en',ZA:'en',GB:'en',US:'en',CA:'en',AU:'en',IE:'en',NZ:'en',ZM:'en',ZW:'en',LR:'en',SL:'en',GM:'en',
  CI:'fr',SN:'fr',TG:'fr',BJ:'fr',BF:'fr',ML:'fr',NE:'fr',CM:'fr',CD:'fr',CG:'fr',GA:'fr',FR:'fr',BE:'fr',MG:'fr',GN:'fr',
  EG:'ar',SA:'ar',AE:'ar',QA:'ar',KW:'ar',BH:'ar',OM:'ar',JO:'ar',LB:'ar',IQ:'ar',SY:'ar',YE:'ar',LY:'ar',MA:'ar',DZ:'ar',TN:'ar',SD:'ar',
  ES:'es',MX:'es',CO:'es',AR:'es',PE:'es',VE:'es',CL:'es',EC:'es',BO:'es',DO:'es',CU:'es',
  BR:'pt',PT:'pt',AO:'pt',MZ:'pt',DE:'de',AT:'de',IT:'it',RU:'ru',TR:'tr',IN:'hi',PK:'ur',BD:'bn',ID:'id',MY:'ms',
  PH:'tl',VN:'vi',TH:'th',CN:'zh',TW:'zh',HK:'zh',JP:'ja',KR:'ko',IR:'fa',TZ:'sw',ET:'am',NL:'nl',PL:'pl',UA:'uk',
});

const baseCode=value=>typeof value==='string'?value.toLowerCase().split(/[-_]/)[0]:'';
const languageFor=profile=>{
  const chosen=baseCode(profile?.chatLanguage);
  if(CODES.has(chosen))return chosen;
  const country=typeof profile?.countryCode==='string'?profile.countryCode.toUpperCase():'';
  return COUNTRY_LANGUAGE[country]||'en';
};

// translate(text, target) -> {text, from}. Injected so tests never call Google.
const createChatTranslator=({db,FieldValue,translate})=>{
  const translateNewMessage=async(conversationId,messageId,message)=>{
    if(!message||message.type!=='text'||typeof message.text!=='string'||!message.text.trim()||message.translation)return {translated:false,reason:'not-applicable'};
    const receiverId=message.receiverId;
    if(typeof receiverId!=='string')return {translated:false,reason:'no-receiver'};
    const receiver=await db.doc(`users/${receiverId}`).get();
    if(!receiver.exists||receiver.data().autoTranslate===false)return {translated:false,reason:'off'};
    return translateInto(conversationId,messageId,message,languageFor(receiver.data()));
  };
  const translateInto=async(conversationId,messageId,message,target)=>{
    const receiverId=message.receiverId;
    const result=await translate(message.text,target);
    const from=baseCode(result?.from);
    const ref=db.doc(`conversations/${conversationId}/messages/${messageId}`);
    if(!result||typeof result.text!=='string'||from===target||result.text.trim()===message.text.trim()){
      await ref.set({translation:{lang:target,same:true}},{merge:true});
      return {translated:false,reason:'same-language'};
    }
    await ref.set({translation:{lang:target,from:from||'',text:result.text.slice(0,4000)}},{merge:true});
    // Off-app requests written in another language are caught after translation.
    const risk=offPlatformRisk(result.text);
    if(risk&&!offPlatformRisk(message.text))await db.doc(`safetyFlags/${messageId}`).set({kind:risk,reason:'off_platform',conversationId,messageId,senderId:message.senderId||'',receiverId,status:'open',viaTranslation:true,createdAt:FieldValue.serverTimestamp()},{merge:true});
    return {translated:true,lang:target};
  };
  // Turning auto-translate back on in a chat fills in the recent messages that
  // arrived while it was off. Only the reader of a message can ask, and only
  // messages without a translation for their current language are sent out.
  const MAX_BATCH=20;
  const translateForReader=async(uid,input={})=>{
    const conversationId=input?.conversationId,ids=input?.messageIds;
    if(typeof uid!=='string'||typeof conversationId!=='string'||!/^[A-Za-z0-9_-]{1,128}__[A-Za-z0-9_-]{1,128}$/.test(conversationId)||!conversationId.split('__').includes(uid))throw new Error('invalid');
    if(!Array.isArray(ids)||!ids.length||ids.length>MAX_BATCH||ids.some(id=>typeof id!=='string'||!/^[A-Za-z0-9_-]{1,200}$/.test(id)))throw new Error('invalid');
    const reader=await db.doc(`users/${uid}`).get();
    const target=languageFor(reader.exists?reader.data():null);
    let translated=0;
    for(const messageId of [...new Set(ids)]){
      const snap=await db.doc(`conversations/${conversationId}/messages/${messageId}`).get();
      const message=snap.exists?snap.data():null;
      if(!message||message.receiverId!==uid||message.type!=='text'||typeof message.text!=='string'||!message.text.trim())continue;
      if(message.translation?.lang===target)continue;
      try{if((await translateInto(conversationId,messageId,message,target)).translated)translated+=1;}
      catch(_){/* one failed message never stops the rest */}
    }
    return {translated,lang:target};
  };
  const setChatLanguage=async(uid,input={})=>{
    if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(key=>!['language','autoTranslate'].includes(key)))throw new Error('invalid');
    const patch={};
    if(input.language!==undefined){if(input.language!==''&&!CODES.has(input.language))throw new Error('invalid');patch.chatLanguage=input.language;}
    if(input.autoTranslate!==undefined){if(typeof input.autoTranslate!=='boolean')throw new Error('invalid');patch.autoTranslate=input.autoTranslate;}
    if(!Object.keys(patch).length)throw new Error('invalid');
    await db.doc(`users/${uid}`).set(patch,{merge:true});
    return {ok:true};
  };
  return {translateNewMessage,translateForReader,setChatLanguage};
};

// Google Cloud Translation v3 using the Functions service account.
const googleTranslate=({projectId,getToken,fetchImpl=fetch})=>async(text,target)=>{
  const token=await getToken();
  const response=await fetchImpl(`https://translation.googleapis.com/v3/projects/${projectId}:translateText`,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({contents:[text],targetLanguageCode:target,mimeType:'text/plain'})});
  if(!response.ok)throw new Error(`translate-failed-${response.status}`);
  const body=await response.json(),item=body?.translations?.[0];
  return item?{text:item.translatedText,from:item.detectedLanguageCode}:null;
};

module.exports={LANGUAGES,COUNTRY_LANGUAGE,languageFor,createChatTranslator,googleTranslate};
