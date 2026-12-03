import React, { createContext, forwardRef, useContext } from 'react';
import { Text as RNText, TextInput as RNTextInput } from 'react-native';
import { COLORS } from '../theme/COLORS';

// React Native draws text black unless a style says otherwise. On the dark
// theme that hides any text without its own color, so these wrappers add the
// theme's text color. Nested Text keeps inheriting from its parent.
const InsideText = createContext(false);

export const Text = forwardRef(({ style, ...props }, ref) => {
  const nested = useContext(InsideText);
  const text = <RNText ref={ref} style={nested ? style : [{ color: COLORS.text }, style]} {...props} />;
  return nested ? text : <InsideText.Provider value>{text}</InsideText.Provider>;
});
Text.displayName = 'Text';

export const TextInput = forwardRef(({ style, placeholderTextColor, ...props }, ref) => (
  <RNTextInput ref={ref} style={[{ color: COLORS.text }, style]} placeholderTextColor={placeholderTextColor || COLORS.textSecondary} {...props} />
));
TextInput.displayName = 'TextInput';
