import { useFonts } from 'expo-font';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { Inter_800ExtraBold } from '@expo-google-fonts/inter/800ExtraBold';
import { Inter_900Black } from '@expo-google-fonts/inter/900Black';

// The Swipe Feed mockups are set in Inter. Custom fonts need one family per
// weight on Android, so ThemedText maps fontWeight to these names.
export const FONT_FILES = { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold, Inter_900Black };

const BY_WEIGHT = { 100: 'Inter_400Regular', 200: 'Inter_400Regular', 300: 'Inter_400Regular', 400: 'Inter_400Regular', normal: 'Inter_400Regular', 500: 'Inter_500Medium', 600: 'Inter_600SemiBold', 700: 'Inter_700Bold', bold: 'Inter_700Bold', 800: 'Inter_800ExtraBold', 900: 'Inter_900Black' };
export const fontFor = (weight) => BY_WEIGHT[String(weight ?? 400)] || 'Inter_400Regular';

let ready = false;
export const fontsReady = () => ready;
export const useAppFonts = () => {
  const [loaded, error] = useFonts(FONT_FILES);
  if (loaded) ready = true;
  // A font that fails to load must not keep the app on the splash screen.
  return loaded || Boolean(error);
};
