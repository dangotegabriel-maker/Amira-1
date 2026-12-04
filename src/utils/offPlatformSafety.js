// Flags messages that try to move a conversation or payment off Amira.
// This is a safety nudge only; reports still go through the normal report flow.
// The server keeps an identical copy in functions/src/offPlatformDomain.js.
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
const pattern = (word) => new RegExp(`(^|[^a-z])${word.replace(/ /g, '[\\s_-]+')}([^a-z]|$)`);
const PAYMENT_PATTERNS = PAYMENT.map(pattern), CONTACT_PATTERNS = CONTACT.map(pattern);

export const OFF_PLATFORM_WORDS = { PAYMENT, CONTACT };

// Payment requests outrank contact swaps because they carry direct financial harm.
export const offPlatformRisk = (text) => {
  if (typeof text !== 'string' || !text.trim()) return null;
  const lower = text.toLowerCase().replace(/[’']/g, '');
  if (PAYMENT_PATTERNS.some((re) => re.test(lower))) return 'payment';
  if (CONTACT_PATTERNS.some((re) => re.test(lower)) || PHONE.test(text)) return 'contact';
  return null;
};

export const hasIncomingOffPlatformRisk = (messages, currentUid) =>
  (messages || []).some((message) => message?.senderId && message.senderId !== currentUid && offPlatformRisk(message.text));

export const OFF_PLATFORM_WARNING = {
  payment: 'Stay safe: never send money outside Amira. Amira staff will never ask you to pay by MoMo, bank transfer or gift card.',
  contact: 'Stay safe: keep chats on Amira. People who push you to other apps or ask for your number may be scammers.',
};

// Shown to the sender before a flagged message goes out.
export const OFF_PLATFORM_SENDER_NOTE = {
  payment: 'Payments outside Amira are not protected. If something goes wrong we cannot help or refund you, and the other person can report the chat.',
  contact: 'Moving chats to other apps or sharing numbers is against Amira’s community rules. Messages like this are reviewed, and repeated attempts can lead to account limits.',
};
