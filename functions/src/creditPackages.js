'use strict';
// Starter credit packages in Ghana cedis (amountMinor is pesewas).
// These are placeholders until the owner confirms final pricing.
const DEFAULT_CREDIT_PACKAGES = Object.freeze({
  ghs_10: { credits: 100, amountMinor: 1000, currency: 'GHS', label: '100 Credits' },
  ghs_25: { credits: 260, amountMinor: 2500, currency: 'GHS', label: '260 Credits' },
  ghs_50: { credits: 540, amountMinor: 5000, currency: 'GHS', label: '540 Credits' },
  ghs_100: { credits: 1120, amountMinor: 10000, currency: 'GHS', label: '1,120 Credits' },
  ghs_200: { credits: 2300, amountMinor: 20000, currency: 'GHS', label: '2,300 Credits' },
});

module.exports = { DEFAULT_CREDIT_PACKAGES };
