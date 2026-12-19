import { useCallback, useEffect, useRef, useState } from 'react';
import { Dimensions, Keyboard, LayoutAnimation, Platform } from 'react-native';
import { windowMetrics } from '../utils/windowMetrics';

// Keeps the chat composer sitting right on top of the Android keyboard.
//
// Earlier versions predicted the padding from the keyboard height, the
// window size and the safe-area inset. Phones disagree about those numbers
// (edge-to-edge, resize, pan), and a wrong guess pushed the composer to the
// top of the chat. This version measures the result instead: after every
// layout it compares the composer's real bottom edge with the top of the
// keyboard and corrects the padding by the difference, so whatever the phone
// itself does, the composer ends up just above the keyboard.

// Top of the keyboard on screen. React Native's screenY is the bottom of the
// visible window area, which is exactly the keyboard top; fall back to the
// reported height when it is missing.
// Preferred: measure up from the bottom of the app window. Android reports
// the keyboard height without the navigation bar, so add that back.
export const keyboardTopInWindow = (coordinates, metrics) => {
  const height = coordinates?.height;
  if (!Number.isFinite(height) || height <= 0 || !Number.isFinite(metrics?.bottom)) return null;
  return metrics.bottom - height - Math.max(0, metrics.navInset || 0);
};

export const keyboardTopOf = (coordinates, screenHeight) => {
  if (Number.isFinite(coordinates?.screenY) && coordinates.screenY > 0) return coordinates.screenY;
  if (Number.isFinite(coordinates?.height) && coordinates.height > 0 && Number.isFinite(screenHeight)) return screenHeight - coordinates.height;
  return null;
};

const TOLERANCE_DP = 3;
const MAX_CORRECTIONS = 8;
// The first check waits a moment so phones that resize the window have done
// so; that avoids lifting the box and then dropping it again.
const SETTLE_DELAYS_MS = [0, 120, 350, 800];

// Ease each move like the keyboard itself instead of jumping.
const ease = () => { try { LayoutAnimation.configureNext(LayoutAnimation.create(180, LayoutAnimation.Types.easeInEaseOut, LayoutAnimation.Properties.opacity)); } catch (_) {} };

// Next padding: move the composer by exactly how far its bottom sits below
// (positive) or above (negative) the keyboard top. Never negative, and never
// more than most of the chat so messages stay visible.
export const correctedPadding = (padding, composerBottom, keyboardTop, viewportHeight) => {
  if (!Number.isFinite(composerBottom) || !Number.isFinite(keyboardTop)) return padding;
  const error = composerBottom - keyboardTop;
  if (Math.abs(error) <= TOLERANCE_DP) return padding;
  const ceiling = Number.isFinite(viewportHeight) && viewportHeight > 0 ? viewportHeight * 0.75 : Infinity;
  return Math.round(Math.min(ceiling, Math.max(0, padding + error)));
};

export const useComposerAboveKeyboard = () => {
  const composer = useRef(null), viewportHeight = useRef(null);
  const source = useRef(''), keyboardTop = useRef(null), padding = useRef(0), corrections = useRef(0), timers = useRef([]), request = useRef(0);
  const [state, setState] = useState({ visible: false, padding: 0, debug: null });

  const measure = useCallback(() => {
    if (Platform.OS !== 'android' || keyboardTop.current == null || !composer.current?.measureInWindow) return;
    const id = ++request.current;
    composer.current.measureInWindow((_x, y, _w, h) => {
      if (id !== request.current || keyboardTop.current == null) return;
      const bottom = y + h, next = correctedPadding(padding.current, bottom, keyboardTop.current, viewportHeight.current);
      const debug = `kb top ${Math.round(keyboardTop.current)} from ${source.current} · box bottom ${Math.round(bottom)} · pad ${next}`;
      if (next === padding.current || corrections.current >= MAX_CORRECTIONS) { setState((s) => s.debug === debug ? s : { ...s, debug }); return; }
      corrections.current += 1;
      padding.current = next;
      ease();
      setState({ visible: true, padding: next, debug });
    });
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };
    const show = Keyboard.addListener('keyboardDidShow', (event) => {
      const fromWindow = keyboardTopInWindow(event?.endCoordinates, windowMetrics), fromScreen = keyboardTopOf(event?.endCoordinates, Dimensions.get('screen')?.height);
      const top = fromWindow ?? fromScreen;
      source.current = fromWindow == null ? 'screen' : `window (screen said ${Math.round(fromScreen ?? -1)})`;
      // A re-sent event (emoji panel, suggestion bar) keeps the current
      // padding and corrects from there.
      if (keyboardTop.current == null) { padding.current = 0; }
      keyboardTop.current = top;
      corrections.current = 0;
      setState((s) => ({ ...s, visible: true }));
      clear();
      timers.current = SETTLE_DELAYS_MS.map((delay) => setTimeout(measure, delay));
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      clear(); request.current += 1; keyboardTop.current = null; if (padding.current) ease(); padding.current = 0; corrections.current = 0;
      setState({ visible: false, padding: 0, debug: null });
    });
    return () => { clear(); request.current += 1; show.remove(); hide.remove(); };
  }, [measure]);

  const onViewportLayout = useCallback((event) => { viewportHeight.current = event?.nativeEvent?.layout?.height ?? viewportHeight.current; measure(); }, [measure]);
  return { composer, onComposerLayout: measure, onViewportLayout, ...state };
};
