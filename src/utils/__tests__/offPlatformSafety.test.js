import { hasIncomingOffPlatformRisk, offPlatformRisk } from '../offPlatformSafety';
test.each([
  ['send me momo first', 'payment'], ['Transfer 50 cedis', 'payment'], ['add me on WhatsApp', 'contact'],
  ['call me 024 123 4567', 'contact'], ['my number is +233 24 123 4567', 'contact'], ['buy me a gift card', 'payment'],
])('%s is flagged as %s', (text, kind) => expect(offPlatformRisk(text)).toBe(kind));
test.each(['hello there', 'I love memories', 'call me at 8', 'transformers movie tonight?', ''])('%s is not flagged', (text) => expect(offPlatformRisk(text)).toBeNull());
test('only messages from the other person trigger the warning', () => {
  expect(hasIncomingOffPlatformRisk([{ senderId: 'me', text: 'whatsapp?' }], 'me')).toBe(false);
  expect(hasIncomingOffPlatformRisk([{ senderId: 'them', text: 'send money' }], 'me')).toBe(true);
});
