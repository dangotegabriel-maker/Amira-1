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
 ['chocolate','Chocolate','🍫',20],
 ['donut','Donut','🍩',25],
 ['kiss','Kiss','💋',30],
 ['lipstick','Lipstick','💄',40],
 ['cupcake','Cupcake','🧁',50],
 ['cocoa','Hot Cocoa','☕',66],
 ['heart','Heart','❤️',99],
 ['love_letter','Love Letter','💌',120],
 ['teddy','Teddy Bear','🧸',150],
 ['kitten','Kitten','🐱',199],
 ['bouquet','Bouquet','💐',250],
 ['butterfly','Butterfly','🦋',299],
 ['champagne','Champagne','🍾',399],
 ['heels','High Heels','👠',499],
 ['diamond','Diamond','💎',599],
 ['ring','Ring','💍',777],
 ['handbag','Handbag','👜',888],
 ['crown','Tiara','👑',999],
 ['masquerade','Masquerade','🎭',1299],
 ['unicorn','Unicorn','🦄',1500],
 ['fireworks','Fireworks','🎆',1999],
 ['ferris_wheel','Ferris Wheel','🎡',2500],
 ['lion','Lion','🦁',2999],
 ['sports_car','Sports Car','🏎️',4999],
 ['helicopter','Helicopter','🚁',6666],
 ['yacht','Yacht','🛥️',8888],
 ['private_jet','Private Jet','✈️',9999],
 ['moonlight','Moonlight','🌙',14999],
 ['castle','Castle','🏰',19999],
 ['rocket','Rocket','🚀',29999],
].map(([giftId,name,emoji,priceCredits],displayOrder)=>Object.freeze({giftId,name,priceCredits,asset:Object.freeze({kind:'emoji',key:emoji}),enabled:true,displayOrder,economicsVersion:ECONOMICS_VERSION})));

// Host share mirrors the 20% platform commission used for calls.
const starterGiftConfig=()=>({enabled:true,version:'gift-catalog-starter-v1',economics:{version:ECONOMICS_VERSION,hostShareBasisPoints:8000},gifts:STARTER_GIFTS.map(g=>({...g,asset:{...g.asset}}))});

// Display tiers by price. Higher tiers get richer tiles and send animations.
const GIFT_TIERS=Object.freeze([
 Object.freeze({id:'sweet',label:'Sweet',min:0}),
 Object.freeze({id:'luxe',label:'Luxe',min:99}),
 Object.freeze({id:'royal',label:'Royal',min:599}),
 Object.freeze({id:'legendary',label:'Legendary',min:5000}),
]);
const giftTier=price=>{const value=Number(price)||0;let tier=GIFT_TIERS[0];for(const t of GIFT_TIERS)if(value>=t.min)tier=t;return tier.id;};

module.exports={STARTER_GIFTS,starterGiftConfig,GIFT_TIERS,giftTier};
