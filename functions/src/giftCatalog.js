'use strict';
// Starter Gift catalogue. Rows are [id, name, emoji, price, minLevel, minBond]:
// minLevel is the Amira Level needed (gifts under 599 Credits are open to
// everyone) and minBond is the bond with that host needed (bond Gifts).
// Prices are in Credits and are placeholders until the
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
 ['sunflower','Sunflower','🌻',35],
 ['lipstick','Lipstick','💄',40],
 ['cupcake','Cupcake','🧁',50],
 ['fan_heart','Fan Heart','💖',55,0,1],
 ['cocoa','Hot Cocoa','☕',66],
 ['heart','Heart','❤️',99],
 ['love_letter','Love Letter','💌',120],
 ['teddy','Teddy Bear','🧸',150],
 ['cake','Cake','🎂',180],
 ['kitten','Kitten','🐱',199],
 ['bouquet','Bouquet','💐',250],
 ['butterfly','Butterfly','🦋',299],
 ['love_lock','Love Lock','🔐',300,0,2],
 ['champagne','Champagne','🍾',399],
 ['heels','High Heels','👠',499],
 ['diamond','Diamond','💎',599,2],
 ['sweetheart','Sweetheart','💞',666,0,3],
 ['ring','Ring','💍',777,2],
 ['handbag','Handbag','👜',888,3],
 ['crown','Tiara','👑',999,3],
 ['serenade','Serenade','🎻',1111,0,4],
 ['masquerade','Masquerade','🎭',1299,4],
 ['unicorn','Unicorn','🦄',1500,4],
 ['fireworks','Fireworks','🎆',1999,5],
 ['forever','Forever','💫',2222,0,5],
 ['ferris_wheel','Ferris Wheel','🎡',2500,5],
 ['lion','Lion','🦁',2999,6],
 ['treasure','Treasure','💰',3999,6],
 ['sports_car','Sports Car','🏎️',4999,6],
 ['helicopter','Helicopter','🚁',6666,7],
 ['yacht','Yacht','🛥️',8888,7],
 ['private_jet','Private Jet','✈️',9999,8],
 ['moonlight','Moonlight','🌙',14999,8],
 ['castle','Castle','🏰',19999,9],
 ['rocket','Rocket','🚀',29999,9],
].map(([giftId,name,emoji,priceCredits,minLevel=0,minBond=0],displayOrder)=>Object.freeze({giftId,name,priceCredits,asset:Object.freeze({kind:'emoji',key:emoji}),enabled:true,displayOrder,economicsVersion:ECONOMICS_VERSION,minLevel,minBond})));

// Host share mirrors the 20% platform commission used for calls.
const starterGiftConfig=()=>({enabled:true,version:'gift-catalog-starter-v2',economics:{version:ECONOMICS_VERSION,hostShareBasisPoints:8000},gifts:STARTER_GIFTS.map(g=>({...g,asset:{...g.asset}}))});

// Display tiers by price. Higher tiers get richer tiles and send animations.
const GIFT_TIERS=Object.freeze([
 Object.freeze({id:'sweet',label:'Sweet',min:0}),
 Object.freeze({id:'luxe',label:'Luxe',min:99}),
 Object.freeze({id:'royal',label:'Royal',min:599}),
 Object.freeze({id:'legendary',label:'Legendary',min:5000}),
]);
const giftTier=price=>{const value=Number(price)||0;let tier=GIFT_TIERS[0];for(const t of GIFT_TIERS)if(value>=t.min)tier=t;return tier.id;};

module.exports={STARTER_GIFTS,starterGiftConfig,GIFT_TIERS,giftTier};
