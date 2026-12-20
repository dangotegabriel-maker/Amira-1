'use strict';
// Starter Gift catalogue. Rows are [id, name, emoji, price, minLevel, minBond, vipOnly]:
// minLevel is the Amira Level needed (gifts under 40,000 Credits are open to
// everyone), minBond is the bond with that host needed (bond Gifts) and
// vipOnly Gifts need any active VIP plan instead of a Level.
// Prices are in Credits and are placeholders until the
// real money side is finalised; change them here (or in Firestore
// giftConfig/current, which always wins) without touching any screen.
// The local emulator falls back to this list when giftConfig/current has not
// been written, so Gifting works during device testing. Production still
// requires an explicit giftConfig/current document.
const ECONOMICS_VERSION='gift-econ-starter-v2';
const STARTER_GIFTS=Object.freeze([
 ['rose','Rose','🌹',1000],
 ['kiss','Kiss','💋',1000,0,0,true],
 ['tulip','Tulip','🌷',1200],
 ['lollipop','Lollipop','🍭',1500],
 ['chocolate','Chocolate','🍫',2000],
 ['cupcake','Cupcake','🧁',2000,0,0,true],
 ['donut','Donut','🍩',2500],
 ['sunflower','Sunflower','🌻',3000,0,0,true],
 ['strawberry','Strawberry','🍓',3500],
 ['lipstick','Lipstick','💄',4000],
 ['butterfly','Butterfly','🦋',5000,0,0,true],
 ['cocoa','Hot Cocoa','☕',5000],
 ['fan_heart','Fan Heart','💖',5500,0,1],
 ['bow','Silk Bow','🎀',6000],
 ['heart','Heart','❤️',6900],
 ['handbag','Handbag','👜',7900],
 ['ring','Ring','💍',8800],
 ['heels','High Heels','👠',9900],
 ['love_letter','Love Letter','💌',10000,0,0,true],
 ['teddy','Teddy Bear','🧸',12900],
 ['rainbow','Rainbow','🌈',14900],
 ['kitten','Kitten','🐱',16600],
 ['cake','Cake','🎂',19900],
 ['bouquet','Bouquet','💐',23300],
 ['crystal_ball','Crystal Ball','🔮',26600],
 ['love_lock','Love Lock','🔐',30000,0,2],
 ['perfume','Perfume','🧴',30000,0,0,true],
 ['champagne','Champagne','🍾',39900],
 ['diamond','Diamond','💎',44400,2],
 ['masquerade','Masquerade','🎭',49900,2],
 ['crown','Tiara','👑',50000,0,0,true],
 ['sweetheart','Sweetheart','💞',66600,0,3],
 ['yacht','Yacht','🛥️',69900,3],
 ['private_jet','Private Jet','✈️',88800,3],
 ['sports_car','Sports Car','🏎️',99900,4],
 ['serenade','Serenade','🎻',111100,0,4],
 ['unicorn','Unicorn','🦄',129900,4],
 ['ferris_wheel','Ferris Wheel','🎡',159900,5],
 ['lion','Lion','🦁',199900,5],
 ['forever','Forever','💫',222200,0,5],
 ['fireworks','Fireworks','🎆',266600,6],
 ['helicopter','Helicopter','🚁',299900,6],
 ['hot_air_balloon','Hot Air Balloon','🎈',333300,7],
 ['treasure','Treasure','💰',399900,7],
 ['moonlight','Moonlight','🌙',444400,8],
 ['rocket','Rocket','🚀',499900,8],
 ['castle','Castle','🏰',599900,9],
 ['grand_stage','Grand Stage','🎤',699900,10],
].map(([giftId,name,emoji,priceCredits,minLevel=0,minBond=0,vipOnly=false],displayOrder)=>Object.freeze({giftId,name,priceCredits,asset:Object.freeze({kind:'emoji',key:emoji}),enabled:true,displayOrder,economicsVersion:ECONOMICS_VERSION,minLevel,minBond,vipOnly})));

// Host share mirrors the 20% platform commission used for calls.
const starterGiftConfig=()=>({enabled:true,version:'gift-catalog-starter-v3',economics:{version:ECONOMICS_VERSION,hostShareBasisPoints:8000},gifts:STARTER_GIFTS.map(g=>({...g,asset:{...g.asset}}))});

// Display tiers by price. Higher tiers get richer tiles and send animations.
const GIFT_TIERS=Object.freeze([
 Object.freeze({id:'sweet',label:'Sweet',min:0}),
 Object.freeze({id:'luxe',label:'Luxe',min:5000}),
 Object.freeze({id:'royal',label:'Royal',min:30000}),
 Object.freeze({id:'legendary',label:'Legendary',min:200000}),
]);
const giftTier=price=>{const value=Number(price)||0;let tier=GIFT_TIERS[0];for(const t of GIFT_TIERS)if(value>=t.min)tier=t;return tier.id;};

module.exports={STARTER_GIFTS,starterGiftConfig,GIFT_TIERS,giftTier};
