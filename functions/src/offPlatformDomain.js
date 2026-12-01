'use strict';
// Flags messages that try to move a conversation or payment off Amira.
// The app keeps an identical copy in src/utils/offPlatformSafety.js; a test
// checks that both classify the same sample messages the same way.
const PAYMENT = [
  'momo', 'mobile money', 'send money', 'send me money', 'transfer', 'cash app', 'cashapp',
  'paypal', 'bank account', 'account number', 'western union', 'gift card', 'bitcoin', 'crypto', 'usdt',
  'pay me outside', 'pay me directly', 'pay directly',
];
const CONTACT = [
  'whatsapp', 'whats app', 'watsapp', 'telegram', 'snapchat', 'snap me', 'signal app',
  'instagram', 'insta', 'facebook', 'messenger', 'tiktok', 'gmail', 'email me',
  'off the app', 'off app', 'off this app', 'off amira', 'outside the app', 'outside this app', 'outside amira',
  'leave the app', 'leave this app', 'leave amira', 'another app', 'other app', 'different app',
  'my number', 'your number', 'phone number', 'my digits', 'call me on', 'text me on', 'dm me',
];
const PHONE = /(?:\+?\d[\s().-]*){9,}/;
const pattern = word => new RegExp(`(^|[^a-z])${word.replace(/ /g, '[\\s_-]+')}([^a-z]|$)`);
const PAYMENT_PATTERNS = PAYMENT.map(pattern), CONTACT_PATTERNS = CONTACT.map(pattern);

// Payment requests outrank contact swaps because they carry direct financial harm.
const offPlatformRisk = text => {
  if (typeof text !== 'string' || !text.trim()) return null;
  const lower = text.toLowerCase().replace(/[’']/g, '');
  if (PAYMENT_PATTERNS.some(re => re.test(lower))) return 'payment';
  if (CONTACT_PATTERNS.some(re => re.test(lower)) || PHONE.test(text)) return 'contact';
  return null;
};

module.exports = {offPlatformRisk, PAYMENT, CONTACT};
