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
export const useAndroidKeyboardOverlap = (bottomInset = 0) => {
  const viewport = useRef(null), keyboardTop = useRef(null), inset = useRef(bottomInset), timers = useRef([]);
  inset.current = bottomInset;
  const [overlap, setOverlap] = useState(0);
  const [visible, setVisible] = useState(false);
  const measurement = useRef(0);
  const measure = useCallback(() => {
    if (Platform.OS !== 'android') return;
    const request = ++measurement.current, top = keyboardTop.current;
    viewport.current?.measureInWindow((_x, y, _width, height) => {
      if (request === measurement.current) setOverlap(keyboardOverlap(y + height, top));
    });
  }, []);
  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = []; };
    const show = Keyboard.addListener('keyboardDidShow', (event) => {
      keyboardTop.current = keyboardTopFrom(event?.endCoordinates, Dimensions.get('screen')?.height, inset.current);
      setVisible(true);
      measure();
      clearTimers();
      timers.current = SETTLE_DELAYS_MS.map((delay) => setTimeout(measure, delay));
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => { clearTimers(); measurement.current++; keyboardTop.current = null; setVisible(false); setOverlap(0); });
    return () => { clearTimers(); measurement.current++; show.remove(); hide.remove(); };
  }, [measure]);
  return { viewport, overlap, visible, measure };
};
