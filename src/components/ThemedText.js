import React, { createContext, forwardRef, useContext } from 'react';
import { StyleSheet, Text as RNText, TextInput as RNTextInput } from 'react-native';
import { COLORS } from '../theme/COLORS';
import { fontFor, fontsReady } from '../theme/fonts';

// React Native draws text black unless a style says otherwise. On the dark
// theme that hides any text without its own color, so these wrappers add the
// theme's text color. Nested Text keeps inheriting from its parent.
// Once Inter has loaded, each weight is drawn with its own Inter file.
const InsideText = createContext(false);

const withFont = (style, nested) => {
  if (!fontsReady()) return style;
  const flat = StyleSheet.flatten(style) || {};
  if (flat.fontFamily) return style;
  if (nested && flat.fontWeight == null) return style;
  return [style, { fontFamily: fontFor(flat.fontWeight), fontWeight: 'normal' }];
};

export const Text = forwardRef(({ style, ...props }, ref) => {
  const nested = useContext(InsideText);
  const text = <RNText ref={ref} style={withFont(nested ? style : [{ color: COLORS.text }, style], nested)} {...props} />;
  return nested ? text : <InsideText.Provider value>{text}</InsideText.Provider>;
});
Text.displayName = 'Text';

export const TextInput = forwardRef(({ style, placeholderTextColor, ...props }, ref) => (
  <RNTextInput ref={ref} style={withFont([{ color: COLORS.text }, style], false)} placeholderTextColor={placeholderTextColor || COLORS.textSecondary} {...props} />
));
TextInput.displayName = 'TextInput';
