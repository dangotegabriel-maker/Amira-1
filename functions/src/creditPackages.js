'use strict';
// Starter credit packages in Ghana cedis (amountMinor is pesewas).
// These are placeholders until the owner confirms final pricing.
// 1,000 Credits is about GH₵1 (100x the original scale, so Gift prices read
// like the big gifting apps: 1,000 up to about 700,000).
const DEFAULT_CREDIT_PACKAGES = Object.freeze({
  ghs_10: { credits: 10000, amountMinor: 1000, currency: 'GHS', label: '10,000 Credits' },
  ghs_25: { credits: 26000, amountMinor: 2500, currency: 'GHS', label: '26,000 Credits' },
  ghs_50: { credits: 54000, amountMinor: 5000, currency: 'GHS', label: '54,000 Credits' },
  ghs_100: { credits: 112000, amountMinor: 10000, currency: 'GHS', label: '112,000 Credits' },
  ghs_200: { credits: 230000, amountMinor: 20000, currency: 'GHS', label: '230,000 Credits' },
});

module.exports = { DEFAULT_CREDIT_PACKAGES };
