// Design preview: renders real screens with sample data so they can be
// screenshotted on the web. Start with: AMIRA_PREVIEW=1 npx expo start --web
import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import MainTabNavigator from '../src/navigation/MainTabNavigator';
import UserProfileScreen from '../src/screens/main/UserProfileScreen';
import ChatDetailScreen from '../src/screens/main/ChatDetailScreen';
import RechargeHubScreen from '../src/screens/main/RechargeHubScreen';
import { UserProvider } from '../src/context/UserContext';

const Stack = createNativeStackNavigator();
const params = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
const screen = params.get('screen') || 'MainTabs';
const tab = params.get('tab') || undefined;

export default function PreviewApp() {
  return <SafeAreaProvider><UserProvider><NavigationContainer>
    <Stack.Navigator initialRouteName={screen} screenOptions={{ headerShown: false }}>
      <Stack.Screen name="MainTabs" component={MainTabNavigator} initialParams={tab ? { screen: tab } : undefined} />
      <Stack.Screen name="UserProfile" component={UserProfileScreen} initialParams={{ userId: 'h1' }} />
      <Stack.Screen name="ChatDetail" component={ChatDetailScreen} initialParams={{ userId: 'h1', name: 'Esi' }} options={{ headerShown: true, title: 'Esi' }} />
      <Stack.Screen name="RechargeHub" component={RechargeHubScreen} />
    </Stack.Navigator>
  </NavigationContainer></UserProvider></SafeAreaProvider>;
}
