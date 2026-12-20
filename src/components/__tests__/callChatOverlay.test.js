import { callMessagesSince, isSwipeAway } from '../CallChatOverlay';

jest.mock('../../services/messagingService', () => ({ messagingService: {} }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: (_t, key) => key === '__esModule' ? false : () => null }));

test('only messages from this call show, newest last, at most six', () => {
  const rows = [
    { id: 'old', text: 'before the call', createdAt: { toMillis: () => 1000 } },
    ...Array.from({ length: 8 }, (_, i) => ({ id: `n${i}`, text: `hi ${i}`, createdAt: { seconds: 10 + i } })),
    { id: 'pending', text: 'just sent', createdAt: null },
    { id: 'gift', type: 'gift', createdAt: null },
  ];
  const shown = callMessagesSince(rows, 5000);
  expect(shown.map((row) => row.id)).toEqual(['n3', 'n4', 'n5', 'n6', 'n7', 'pending']);
});

test('a left-to-right swipe hides the chat; vertical drags and short moves do not', () => {
  expect(isSwipeAway({ dx: 120, dy: 10 })).toBe(true);
  expect(isSwipeAway({ dx: 40, dy: 0 })).toBe(false);
  expect(isSwipeAway({ dx: 90, dy: 80 })).toBe(false);
  expect(isSwipeAway({ dx: -120, dy: 0 })).toBe(false);
});
