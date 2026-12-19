import { useCallback, useEffect, useRef, useState } from 'react';
import { Dimensions, Keyboard, Platform } from 'react-native';

export const keyboardOverlap = (bottom, keyboardTop) => keyboardTop == null ? 0 : Math.max(0, bottom - keyboardTop);

// Android reports the keyboard top two ways. Some edge-to-edge phones report a
// visible-frame bottom (screenY) that ignores the keyboard, so also derive the
// top from the keyboard's own height and the navigation bar, and trust the
// higher of the two.
export const keyboardTopFrom = (coordinates, screenHeight, bottomInset = 0) => {
  const reported = Number.isFinite(coordinates?.screenY) ? coordinates.screenY : null;
  const height = coordinates?.height;
  const derived = Number.isFinite(height) && height > 0 && Number.isFinite(screenHeight) ? screenHeight - height - Math.max(0, bottomInset || 0) : null;
  if (reported == null) return derived;
  return derived == null ? reported : Math.min(reported, derived);
};

// Late re-measures catch phones that resize the window after the keyboard event.
const SETTLE_DELAYS_MS = [120, 360, 700];

// Measure the outer viewport, not the composer. Native adjustResize therefore
// produces zero; only an actual residual occlusion receives compensation.
// Second opinion that ignores coordinate spaces: how much the keyboard covers,
// minus how much the window already shrank for it. Guards against phones that
// report window coordinates offset from screen coordinates.
export const heightOverlap = (keyboardHeight, bottomInset, baselineHeight, currentHeight) => {
  if (!Number.isFinite(keyboardHeight) || keyboardHeight <= 0 || !Number.isFinite(baselineHeight) || !Number.isFinite(currentHeight)) return 0;
  const shrink = Math.max(0, baselineHeight - currentHeight);
  return Math.max(0, keyboardHeight + Math.max(0, bottomInset || 0) - shrink);
};

// The viewport shrank by most of the keyboard height: native resize already
// moved the composer, so no extra padding is needed.
// The window shrinking at all (beyond small layout jitter) means Android did
// the resize itself. Do not compare against the reported keyboard height:
// some phones report it far too large, which used to fake a "no resize" and
// push the composer to the top of the chat.
export const RESIZE_THRESHOLD_DP = 80;
const MAX_OVERLAP_SHARE = 0.55;
export const windowResized = (_keyboardHeight, baselineHeight, currentHeight) => Number.isFinite(baselineHeight) && baselineHeight > 0 && Number.isFinite(currentHeight) && baselineHeight - currentHeight >= RESIZE_THRESHOLD_DP;

export const useAndroidKeyboardOverlap = (bottomInset = 0) => {
  const viewport = useRef(null), keyboardTop = useRef(null), keyboardHeight = useRef(null), baseline = useRef(null), inset = useRef(bottomInset), timers = useRef([]);
  inset.current = bottomInset;
  const [overlap, setOverlap] = useState(0);
  const [visible, setVisible] = useState(false);
  const measurement = useRef(0);
  const measure = useCallback(() => {
    if (Platform.OS !== 'android') return;
    const request = ++measurement.current, top = keyboardTop.current, kbHeight = keyboardHeight.current;
    viewport.current?.measureInWindow((_x, y, _width, height) => {
      if (request !== measurement.current) return;
      // Keep the tallest closed-keyboard height. Android often resizes the
      // window a moment before keyboardDidShow, so a layout pass in between
      // would otherwise record the already-shrunk height and the keyboard
      // would be counted twice, pushing the composer to the top of the chat.
      if (top == null) { baseline.current = Math.max(baseline.current || 0, height); return; }
      if (windowResized(kbHeight, baseline.current, height)) { setOverlap(0); return; }
      // Some phones (seen on Samsung) report keyboard heights and positions
      // far larger than the real keyboard. Never let padding swallow most of
      // the chat: the message list must stay visible above the composer.
      setOverlap(Math.min(Math.max(0, height * MAX_OVERLAP_SHARE), Math.max(keyboardOverlap(y + height, top), heightOverlap(kbHeight, inset.current, baseline.current, height))));
    });
  }, []);
  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = []; };
    const show = Keyboard.addListener('keyboardDidShow', (event) => {
      keyboardTop.current = keyboardTopFrom(event?.endCoordinates, Dimensions.get('screen')?.height, inset.current);
      keyboardHeight.current = event?.endCoordinates?.height;
      setVisible(true);
      measure();
      clearTimers();
      timers.current = SETTLE_DELAYS_MS.map((delay) => setTimeout(measure, delay));
    });
    const dims = Dimensions.addEventListener?.('change', () => { baseline.current = null; });
    const hide = Keyboard.addListener('keyboardDidHide', () => { clearTimers(); measurement.current++; keyboardTop.current = null; keyboardHeight.current = null; setVisible(false); setOverlap(0); });
    return () => { clearTimers(); measurement.current++; show.remove(); hide.remove(); dims?.remove?.(); };
  }, [measure]);
  return { viewport, overlap, visible, measure };
};
