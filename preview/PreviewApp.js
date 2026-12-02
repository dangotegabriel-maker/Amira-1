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
import HostEarningsScreen from '../src/screens/host/HostEarningsScreen';
import InviteEarnScreen from '../src/screens/main/InviteEarnScreen';
import VIPStoreScreen from '../src/screens/main/VIPStoreScreen';
import ContactsScreen from '../src/screens/main/ContactsScreen';
import FindByIdScreen from '../src/screens/main/FindByIdScreen';
import WalletScreen from '../src/screens/main/WalletScreen';
import EditProfileScreen from '../src/screens/main/EditProfileScreen';
import SettingsScreen from '../src/screens/main/SettingsScreen';
import QuickMatchHistoryScreen from '../src/screens/main/QuickMatchHistoryScreen';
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
      <Stack.Screen name="HostEarnings" component={HostEarningsScreen} options={{ headerShown: true, title: 'Earnings' }} />
      <Stack.Screen name="InviteEarn" component={InviteEarnScreen} options={{ headerShown: true, title: 'Invite & Earn' }} />
      <Stack.Screen name="VIPStore" component={VIPStoreScreen} options={{ headerShown: true, title: 'VIP' }} />
      <Stack.Screen name="Contacts" component={ContactsScreen} initialParams={{ tab: params.get('ctab') || 'close' }} options={{ headerShown: true, title: 'Contacts' }} />
      <Stack.Screen name="FindById" component={FindByIdScreen} options={{ headerShown: true, title: 'Find by Amira ID' }} />
      <Stack.Screen name="Wallet" component={WalletScreen} options={{ headerShown: true, title: 'Wallet' }} />
      <Stack.Screen name="EditProfile" component={EditProfileScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} options={{ headerShown: true, title: 'Settings' }} />
      <Stack.Screen name="QuickMatchHistory" component={QuickMatchHistoryScreen} initialParams={{ history: [
        { requestId: 'q3', status: 'completed', createdAtMs: Date.now() - 3600000, host: { uid: 'h1', username: 'Esi', profilePic: 'https://preview.amira.local/img/p1.png' } },
        { requestId: 'q2', status: 'no_match', createdAtMs: Date.now() - 86400000 },
        { requestId: 'q1', status: 'completed', createdAtMs: Date.now() - 2 * 86400000, host: { uid: 'h2', username: 'Abena', profilePic: 'https://preview.amira.local/img/p2.png' } },
      ] }} options={{ headerShown: true, title: 'Match history' }} />
    </Stack.Navigator>
  </NavigationContainer></UserProvider></SafeAreaProvider>;
}
