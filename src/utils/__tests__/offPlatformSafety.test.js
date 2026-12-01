import { hasIncomingOffPlatformRisk, offPlatformRisk, OFF_PLATFORM_WORDS } from '../offPlatformSafety';
const server = require('../../../functions/src/offPlatformDomain');
const FLAGGED = [
  ['send me momo first', 'payment'], ['Transfer 50 cedis', 'payment'], ['add me on WhatsApp', 'contact'],
  ['call me 024 123 4567', 'contact'], ['my number is +233 24 123 4567', 'contact'], ['buy me a gift card', 'payment'],
  ["let's move off the app", 'contact'], ['Lets move off-app', 'contact'], ['can we talk outside the app?', 'contact'],
  ['use another app', 'contact'], ['whats your number', 'contact'], ['follow my insta', 'contact'], ['DM me on Instagram', 'contact'],
  ['pay me directly and skip Amira', 'payment'], ['leave amira with me', 'contact'],
];
const SAFE = ['hello there', 'I love memories', 'call me at 8', 'transformers movie tonight?', '', 'that was instant', 'the other apple', 'happy to be on the app'];
test.each(FLAGGED)('%s is flagged as %s', (text, kind) => expect(offPlatformRisk(text)).toBe(kind));
test.each(SAFE)('%s is not flagged', (text) => expect(offPlatformRisk(text)).toBeNull());
test('server and app classify every sample the same way', () => {
  [...FLAGGED.map(([text]) => text), ...SAFE].forEach((text) => expect(server.offPlatformRisk(text)).toBe(offPlatformRisk(text)));
});
test('only messages from the other person trigger the warning', () => {
  expect(hasIncomingOffPlatformRisk([{ senderId: 'me', text: 'whatsapp?' }], 'me')).toBe(false);
  expect(hasIncomingOffPlatformRisk([{ senderId: 'them', text: 'send money' }], 'me')).toBe(true);
});
test('server and app share one word list', () => {
  expect(OFF_PLATFORM_WORDS.PAYMENT).toEqual(server.PAYMENT);
  expect(OFF_PLATFORM_WORDS.CONTACT).toEqual(server.CONTACT);
});
