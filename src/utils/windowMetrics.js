// Where the app window ends, in the same coordinates React Native uses for
// measureInWindow. Recorded by the screen frame while the keyboard is closed.
// Some phones place the app window a little below the top of the screen, so
// the keyboard position Android reports (in screen coordinates) is off by that
// amount; measuring from the window's own bottom avoids the mismatch.
export const windowMetrics = { bottom: null, navInset: 0 };
export const recordWindowBottom = (bottom, navInset) => {
  if (Number.isFinite(bottom) && bottom > 0) windowMetrics.bottom = bottom;
  if (Number.isFinite(navInset) && navInset >= 0) windowMetrics.navInset = navInset;
};
