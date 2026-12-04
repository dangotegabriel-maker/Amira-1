import { DarkTheme } from '@react-navigation/native';
import { COLORS } from './COLORS';

// Dark navigation theme so headers, cards and screen backgrounds match the Swipe Feed look.
export const NAVIGATION_THEME = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, primary: COLORS.primary, background: COLORS.background, card: COLORS.background, text: COLORS.text, border: COLORS.divider, notification: COLORS.primary },
};
