import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

export const keyboardOverlap = (bottom, keyboardTop) => keyboardTop == null ? 0 : Math.max(0, bottom - keyboardTop);

// Measure the outer viewport, not the composer. Native adjustResize therefore
// produces zero; only an actual residual occlusion receives compensation.
export const useAndroidKeyboardOverlap = () => {
  const viewport = useRef(null), keyboardTop = useRef(null);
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
    const show = Keyboard.addListener('keyboardDidShow', (event) => {
      keyboardTop.current = event.endCoordinates.screenY;
      setVisible(true);
      measure();
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => { measurement.current++; keyboardTop.current = null; setVisible(false); setOverlap(0); });
    return () => { measurement.current++; show.remove(); hide.remove(); };
  }, [measure]);
  return { viewport, overlap, visible, measure };
};
