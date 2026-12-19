import { act, renderHook } from '@testing-library/react-native';
import { Dimensions, Keyboard, Platform } from 'react-native';
import { correctedPadding, keyboardTopOf, useComposerAboveKeyboard } from '../useComposerAboveKeyboard';

let events, layout;
beforeEach(() => {
  jest.useFakeTimers();
  jest.replaceProperty(Platform, 'OS', 'android');
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 411, height: 891 });
  events = {};
  jest.spyOn(Keyboard, 'addListener').mockImplementation((name, cb) => { events[name] = cb; return { remove: jest.fn() }; });
});
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

// A fake phone: where the composer's bottom lands for a given padding.
const phone = (bottomFor) => {
  const hook = renderHook(() => useComposerAboveKeyboard());
  hook.result.current.composer.current = { measureInWindow: (cb) => { const p = hook.result.current.padding; const h = 66; cb(0, bottomFor(p) - h, 411, h); } };
  act(() => hook.result.current.onViewportLayout({ nativeEvent: { layout: { height: 795 } } }));
  return hook;
};
const settle = (hook) => { for (let i = 0; i < 10; i++) { act(() => jest.advanceTimersByTime(300)); act(() => hook.result.current.onComposerLayout()); } };

test('window that does not resize: padding lifts the composer exactly to the keyboard', () => {
  const hook = phone((p) => 891 - p);
  act(() => events.keyboardDidShow({ endCoordinates: { screenY: 484, height: 383 } }));
  settle(hook);
  expect(hook.result.current.padding).toBe(407);
  hook.unmount();
});

test('window that already resized: no padding, composer stays on the keyboard', () => {
  const hook = phone((p) => 484 - p);
  act(() => events.keyboardDidShow({ endCoordinates: { screenY: 484, height: 383 } }));
  settle(hook);
  expect(hook.result.current.padding).toBe(0);
  hook.unmount();
});

test('phone that also pans the window still converges instead of jumping to the top', () => {
  // The system already moved things up by 200dp; only the rest is padding.
  const hook = phone((p) => 891 - 200 - p);
  act(() => events.keyboardDidShow({ endCoordinates: { screenY: 484, height: 383 } }));
  settle(hook);
  expect(hook.result.current.padding).toBe(207);
  hook.unmount();
});

test('hiding the keyboard removes the padding', () => {
  const hook = phone((p) => 891 - p);
  act(() => events.keyboardDidShow({ endCoordinates: { screenY: 484, height: 383 } }));
  settle(hook);
  act(() => events.keyboardDidHide());
  expect(hook.result.current).toMatchObject({ padding: 0, visible: false });
  hook.unmount();
});

test('pure helpers', () => {
  expect(keyboardTopOf({ screenY: 484, height: 383 }, 891)).toBe(484);
  expect(keyboardTopOf({ height: 383 }, 891)).toBe(508);
  expect(keyboardTopOf(undefined, 891)).toBe(null);
  expect(correctedPadding(0, 891, 484, 795)).toBe(407);
  expect(correctedPadding(407, 486, 484, 795)).toBe(407);
  expect(correctedPadding(0, 891, 0.5, 400)).toBe(300);
  expect(correctedPadding(100, 300, 484, 795)).toBe(0);
});

test('window placed below the top of the screen: measure up from the window bottom, not from screenY', () => {
  const { windowMetrics } = require('../../utils/windowMetrics');
  // Window is 35dp lower than the screen, so screenY (474) is 35 too low in window terms.
  windowMetrics.bottom = 798; windowMetrics.navInset = 16;
  const hook = phone((p) => 798 - p);
  act(() => events.keyboardDidShow({ endCoordinates: { screenY: 474, height: 343 } }));
  settle(hook);
  expect(hook.result.current.padding).toBe(359);
  windowMetrics.bottom = null; windowMetrics.navInset = 0;
  hook.unmount();
});

test('keyboardTopInWindow helper', () => {
  const { keyboardTopInWindow } = require('../useComposerAboveKeyboard');
  expect(keyboardTopInWindow({ height: 343 }, { bottom: 798, navInset: 16 })).toBe(439);
  expect(keyboardTopInWindow({ height: 343 }, { bottom: null })).toBe(null);
});
