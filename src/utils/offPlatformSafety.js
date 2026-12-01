// Flags messages that try to move a conversation or payment off Amira.
// This is a safety nudge only; reports still go through the normal report flow.
const KEYWORDS = [
  'whatsapp', 'whats app', 'telegram', 'snapchat', 'snap me', 'signal app',
  'momo', 'mobile money', 'send money', 'send me money', 'transfer', 'cash app', 'cashapp',
  'paypal', 'bank account', 'account number', 'western union', 'gift card', 'bitcoin', 'crypto', 'usdt',
];
const PHONE = /(?:\+?\d[\s().-]*){9,}/;

const PAYMENT = new Set(['momo', 'mobile money', 'send money', 'send me money', 'transfer', 'cash app', 'cashapp', 'paypal', 'bank account', 'account number', 'western union', 'gift card', 'bitcoin', 'crypto', 'usdt']);
const matches = (lower, word) => new RegExp(`(^|[^a-z])${word.replace(/ /g, '\\s+')}([^a-z]|$)`).test(lower);

// Payment requests outrank contact swaps because they carry direct financial harm.
export const offPlatformRisk = (text) => {
  if (typeof text !== 'string' || !text.trim()) return null;
  const lower = text.toLowerCase();
  const hits = KEYWORDS.filter((word) => matches(lower, word));
  if (hits.some((word) => PAYMENT.has(word))) return 'payment';
  if (hits.length || PHONE.test(text)) return 'contact';
  return null;
};

export const hasIncomingOffPlatformRisk = (messages, currentUid) =>
  (messages || []).some((message) => message?.senderId && message.senderId !== currentUid && offPlatformRisk(message.text));

export const OFF_PLATFORM_WARNING = {
  payment: 'Stay safe: never send money outside Amira. Amira staff will never ask you to pay by MoMo, bank transfer or gift card.',
  contact: 'Stay safe: keep chats on Amira. People who push you to other apps or ask for your number may be scammers.',
};
