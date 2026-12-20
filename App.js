import 'react-native-gesture-handler';
import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { NAVIGATION_THEME } from './src/theme/navigationTheme';
import RootNavigator from './src/navigation/RootNavigator';
import { UserProvider, useUser } from './src/context/UserContext';
import { presenceService } from './src/services/presenceService';
import FreeNowBanner from './src/components/FreeNowBanner';
import { DialogHost } from './src/components/AppDialog';
import SplashScreen from './src/screens/onboarding/SplashScreen';
import { useAppFonts } from './src/theme/fonts';
import { applyUpdateOnLaunch } from './src/services/appUpdates';

const AppContent = () => {
  console.log('BOOT: AppContent rendered');
  const { user, loading, authenticatedSession } = useUser();
  const [splashReady, setSplashReady] = React.useState(false);
  const fontsLoaded = useAppFonts();
  useEffect(() => { applyUpdateOnLaunch(); }, []);
  useEffect(() => {
    const timer = setTimeout(() => setSplashReady(true), 1100);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => user?.uid ? presenceService.start(authenticatedSession) : undefined, [user?.uid, authenticatedSession]);
  if (loading || !splashReady || !fontsLoaded) return <SplashScreen />;
  return (
    <>
      <RootNavigator />
      <FreeNowBanner />
      <StatusBar style="light" />
    </>
  );
};

export default function App() {
  console.log('BOOT: App rendered');
  return (
    <SafeAreaProvider>
      <UserProvider>
        <NavigationContainer theme={NAVIGATION_THEME}>
          <AppContent />
        </NavigationContainer>
        <DialogHost />
      </UserProvider>
    </SafeAreaProvider>
  );
}
