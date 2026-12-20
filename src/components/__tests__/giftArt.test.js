import React from 'react';
import { act, render } from '@testing-library/react-native';
jest.mock('../../services/hapticService', () => ({ hapticService: { mediumImpact: jest.fn(), heavyImpact: jest.fn() } }));
const GiftArt = require('../GiftArt').default;
const GiftBurst = require('../GiftBurst').default;
const { STARTER_GIFTS, giftTier } = require('../../../shared/giftCatalog');

test('catalogue has paged tiers from 1,000 up to about 700,000 Credits', () => {
  expect(STARTER_GIFTS.length % 8).toBe(0);
  const prices = STARTER_GIFTS.map((g) => g.priceCredits);
  expect(prices).toEqual([...prices].sort((a, b) => a - b));
  expect(prices[0]).toBe(1000);
  expect(prices[prices.length - 1]).toBe(699900);
  expect(new Set(prices.map(giftTier))).toEqual(new Set(['sweet', 'luxe', 'royal', 'legendary']));
});

test.each(['rose', 'bouquet', 'ring', 'castle'])('%s renders as art and as a send celebration, then finishes', (id) => {
  jest.useFakeTimers();
  const gift = STARTER_GIFTS.find((g) => g.giftId === id), done = jest.fn();
  const art = render(<GiftArt gift={gift} size={58} />);
  expect(art.getByText(gift.asset.key)).toBeTruthy();
  art.unmount();
  const burst = render(<GiftBurst gift={gift} onDone={done} />);
  expect(burst.getByText(`${gift.name} sent!`)).toBeTruthy();
  act(() => jest.advanceTimersByTime(4000));
  expect(done).toHaveBeenCalled();
  burst.unmount();
  jest.useRealTimers();
});
