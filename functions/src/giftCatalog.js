'use strict';
// Starter Gift catalogue. Prices are in Credits and are placeholders until the
// real money side is finalised; change them here (or in Firestore
// giftConfig/current, which always wins) without touching any screen.
// The local emulator falls back to this list when giftConfig/current has not
// been written, so Gifting works during device testing. Production still
// requires an explicit giftConfig/current document.
const ECONOMICS_VERSION='gift-econ-starter-v1';
const STARTER_GIFTS=Object.freeze([
 ['rose','Rose','🌹',10],
 ['lollipop','Lollipop','🍭',15],
 ['heart','Heart','❤️',20],
 ['kiss','Kiss','💋',30],
 ['coffee','Coffee','☕',40],
 ['teddy','Teddy Bear','🧸',50],
 ['bouquet','Bouquet','💐',99],
 ['ring','Ring','💍',199],
 ['crown','Crown','👑',299],
 ['sports_car','Sports Car','🏎️',499],
 ['yacht','Yacht','🛥️',999],
 ['castle','Castle','🏰',1999],
].map(([giftId,name,emoji,priceCredits],displayOrder)=>Object.freeze({giftId,name,priceCredits,asset:Object.freeze({kind:'emoji',key:emoji}),enabled:true,displayOrder,economicsVersion:ECONOMICS_VERSION})));

// Host share mirrors the 20% platform commission used for calls.
const starterGiftConfig=()=>({enabled:true,version:'gift-catalog-starter-v1',economics:{version:ECONOMICS_VERSION,hostShareBasisPoints:8000},gifts:STARTER_GIFTS.map(g=>({...g,asset:{...g.asset}}))});

module.exports={STARTER_GIFTS,starterGiftConfig};
