// Design preview: renders real screens with sample data so they can be
// screenshotted on the web. Start with: AMIRA_PREVIEW=1 npx expo start --web
import React, { useEffect } from 'react';
import { Alert } from 'react-native';
import { Clock, LayoutGrid } from 'lucide-react-native';
import { DialogHost } from '../src/components/AppDialog';
import IncomingCallCard from '../src/components/IncomingCallCard';
import { NavigationContainer } from '@react-navigation/native';
import { NAVIGATION_THEME } from '../src/theme/navigationTheme';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import MainTabNavigator from '../src/navigation/MainTabNavigator';
import BirthdaySetupScreen from '../src/screens/onboarding/BirthdaySetupScreen';
import CountrySetupScreen from '../src/screens/onboarding/CountrySetupScreen';
import GenderSetupScreen from '../src/screens/onboarding/GenderSetupScreen';
import InterestsScreen from '../src/screens/onboarding/InterestsScreen';
import LocationPermissionScreen from '../src/screens/onboarding/LocationPermissionScreen';
import LoginScreen from '../src/screens/onboarding/LoginScreen';
import NameSetupScreen from '../src/screens/onboarding/NameSetupScreen';
import PhotoUploadScreen from '../src/screens/onboarding/PhotoUploadScreen';
import RoleSelectionScreen from '../src/screens/onboarding/RoleSelectionScreen';
import SplashScreen from '../src/screens/onboarding/SplashScreen';
import BlockedUsersScreen from '../src/screens/main/BlockedUsersScreen';
import CallSummaryScreen from '../src/screens/main/CallSummaryScreen';
import ChangePasswordScreen from '../src/screens/main/ChangePasswordScreen';
import ChatDetailScreen from '../src/screens/main/ChatDetailScreen';
import ChatLanguageScreen from '../src/screens/main/ChatLanguageScreen';
import CommunityGuidelinesScreen from '../src/screens/main/CommunityGuidelinesScreen';
import ContactsScreen from '../src/screens/main/ContactsScreen';
import EditProfileScreen from '../src/screens/main/EditProfileScreen';
import FindByIdScreen from '../src/screens/main/FindByIdScreen';
import FollowingScreen from '../src/screens/main/FollowingScreen';
import GiftLedgerScreen from '../src/screens/main/GiftLedgerScreen';
import HelpSupportScreen from '../src/screens/main/HelpSupportScreen';
import HomeScreen from '../src/screens/main/HomeScreen';
import InviteEarnScreen from '../src/screens/main/InviteEarnScreen';
import LeaderboardScreen from '../src/screens/main/LeaderboardScreen';
import MatchScreen from '../src/screens/main/MatchScreen';
import MemberJourneyScreen from '../src/screens/main/MemberJourneyScreen';
import MessageHomeScreen from '../src/screens/main/MessageHomeScreen';
import MomentsScreen from '../src/screens/main/MomentsScreen';
import MyLevelScreen from '../src/screens/main/MyLevelScreen';
import MyProfileScreen from '../src/screens/main/MyProfileScreen';
import MyStoriesScreen from '../src/screens/main/MyStoriesScreen';
import QuickMatchHistoryScreen from '../src/screens/main/QuickMatchHistoryScreen';
import RechargeHubScreen from '../src/screens/main/RechargeHubScreen';
import RewardsScreen from '../src/screens/main/RewardsScreen';
import SettingsScreen from '../src/screens/main/SettingsScreen';
import StoryViewerScreen from '../src/screens/main/StoryViewerScreen';
import TermsPrivacyScreen from '../src/screens/main/TermsPrivacyScreen';
import UserProfileScreen from '../src/screens/main/UserProfileScreen';
import VIPStoreScreen from '../src/screens/main/VIPStoreScreen';
import VideoCallScreen from '../src/screens/main/VideoCallScreen';
import VipInfoScreen from '../src/screens/main/VipInfoScreen';
import WalletScreen from '../src/screens/main/WalletScreen';
import WhoViewedMeScreen from '../src/screens/main/WhoViewedMeScreen';
import HostActivityScreen from '../src/screens/host/HostActivityScreen';
import HostApplicationScreen from '../src/screens/host/HostApplicationScreen';
import HostDashboardScreen from '../src/screens/host/HostDashboardScreen';
import HostEarningsScreen from '../src/screens/host/HostEarningsScreen';
import HostPendingScreen from '../src/screens/host/HostPendingScreen';
import HostVisitorsScreen from '../src/screens/host/HostVisitorsScreen';
import { UserProvider } from '../src/context/UserContext';
import { STACK_SCREEN_OPTIONS } from '../src/navigation/stackOptions';
import { useAppFonts } from '../src/theme/fonts';
import { HOSTS, STORIES_PREVIEW } from './mocks/data';

const Stack = createNativeStackNavigator();
const params = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
const screen = params.get('screen') || 'MainTabs';
const tab = params.get('tab') || undefined;
const now = Date.now();
// Route params a screen needs to open the way it would in the app.
const INITIAL = {
  UserProfile: { userId: params.get('user') || 'h1' },
  ChatDetail: params.get('role') === 'host' ? { userId: 'c1', name: 'Kwame' } : { userId: 'h1', name: 'Esi' },
  Contacts: { tab: params.get('ctab') || 'close' },
  StoryViewer: { queue: HOSTS.filter((host) => host.hasActiveStory).map((host, i) => (i === 0 ? { ...host, stories: STORIES_PREVIEW } : host)), startIndex: 0 },
  VideoCall: { creator: HOSTS[0], call: { callId: 'c1', status: params.get('call') || 'connected', ratePerMinute: 2500, billingMode: 'paid', connectedAtMs: now - 95000, callerId: 'me', receiverId: 'h1', participantIds: ['me', 'h1'] } },
  CallSummary: { callId: 'c1', duration: 754, coinsSpent: 300, targetUserId: 'h1', targetUserName: 'Esi', targetUserPhoto: HOSTS[0].profilePic, isConsumer: true },
  QuickMatchHistory: { history: [
    { requestId: 'q3', status: 'completed', createdAtMs: now - 3600000, host: { uid: 'h1', username: 'Esi', profilePic: 'https://preview.amira.local/img/p1.png' } },
    { requestId: 'q2', status: 'no_match', createdAtMs: now - 86400000 },
    { requestId: 'q1', status: 'completed', createdAtMs: now - 2 * 86400000, host: { uid: 'h2', username: 'Abena', profilePic: 'https://preview.amira.local/img/p2.png' } },
  ] },
};
const SCREENS = [
  ['BirthdaySetup', BirthdaySetupScreen],
  ['CountrySetup', CountrySetupScreen],
  ['GenderSetup', GenderSetupScreen],
  ['Interests', InterestsScreen],
  ['LocationPermission', LocationPermissionScreen],
  ['Login', LoginScreen],
  ['NameSetup', NameSetupScreen],
  ['PhotoUpload', PhotoUploadScreen],
  ['RoleSelection', RoleSelectionScreen],
  ['Splash', SplashScreen],
  ['BlockedUsers', BlockedUsersScreen, { options: { headerShown: true, title: 'Blocked people' } }],
  ['CallSummary', CallSummaryScreen],
  ['ChangePassword', ChangePasswordScreen, { options: { headerShown: true, title: 'Password' } }],
  ['ChatDetail', ChatDetailScreen, { options: { headerShown: true, title: 'Chat' } }],
  ['ChatLanguage', ChatLanguageScreen, { options: { headerShown: true, title: 'Chat language' } }],
  ['CommunityGuidelines', CommunityGuidelinesScreen, { options: { headerShown: true, title: 'Community rules' } }],
  ['Contacts', ContactsScreen, { options: { headerShown: true, title: 'Contacts' } }],
  ['EditProfile', EditProfileScreen],
  ['FindById', FindByIdScreen, { options: { headerShown: true, title: 'Find by Amira ID' } }],
  ['FollowingList', FollowingScreen, { options: { headerShown: true, title: 'Following' } }],
  ['GiftLedger', GiftLedgerScreen],
  ['HelpSupport', HelpSupportScreen, { options: { headerShown: true, title: 'Help and support' } }],
  ['Home', HomeScreen],
  ['InviteEarn', InviteEarnScreen, { options: { headerShown: true, title: 'Invite and earn' } }],
  ['Leaderboard', LeaderboardScreen, { options: { headerShown: true, title: 'Top supporters' } }],
  ['Match', MatchScreen],
  ['MemberJourney', MemberJourneyScreen],
  ['MessageHome', MessageHomeScreen],
  ['Moments', MomentsScreen, { options: { headerShown: true, title: 'Moments' } }],
  ['MyLevel', MyLevelScreen, { options: { headerShown: true, title: 'My Level' } }],
  ['MyProfile', MyProfileScreen],
  ['MyStories', MyStoriesScreen, { options: { headerShown: true, title: 'Stories and Moments' } }],
  ['QuickMatchHistory', QuickMatchHistoryScreen, { options: { headerShown: true, title: 'Match history' } }],
  ['RechargeHub', RechargeHubScreen],
  ['Rewards', RewardsScreen, { options: { headerShown: true, title: 'Rewards and tasks' } }],
  ['Settings', SettingsScreen, { options: { headerShown: true, title: 'Settings' } }],
  ['StoryViewer', StoryViewerScreen],
  ['TermsPrivacy', TermsPrivacyScreen, { options: { headerShown: true, title: 'Terms and privacy' } }],
  ['UserProfile', UserProfileScreen],
  ['VIPStore', VIPStoreScreen, { options: { headerShown: true, title: 'VIP store' } }],
  ['VideoCall', VideoCallScreen],
  ['VipInfo', VipInfoScreen, { options: { headerShown: true, title: 'Amira VIP' } }],
  ['Wallet', WalletScreen, { options: { headerShown: true, title: 'Wallet' } }],
  ['WhoViewedMe', WhoViewedMeScreen, { options: { headerShown: true, title: 'Who viewed me' } }],
  ['HostActivity', HostActivityScreen],
  ['HostApplication', HostApplicationScreen],
  ['HostDashboard', HostDashboardScreen],
  ['HostEarnings', HostEarningsScreen, { options: { headerShown: true, title: 'Earnings' } }],
  ['HostPending', HostPendingScreen],
  ['HostVisitors', HostVisitorsScreen, { options: { headerShown: true, title: 'Profile visitors' } }],
];

import GiftTray from '../src/components/GiftTray';
import { View } from 'react-native';
const GiftTrayPreview = () => <View style={{ flex: 1, backgroundColor: '#0B0A0D' }}><GiftTray visible hostUid="preview-host" onClose={() => {}} /></View>;
SCREENS.push(['GiftTrayPreview', GiftTrayPreview]);
// ?dialog=story or ?dialog=confirm opens a sample pop-up over the screen.
const SAMPLE_DIALOGS = {
  story: () => Alert.alert('Where should this go?', 'Pick how long people can see it.', [
    { text: 'Just 24 hours', sub: 'Shows in Stories, then disappears', icon: Clock },
    { text: 'Keep as Moment', sub: 'Stays on your profile after 24 hours', icon: LayoutGrid },
  ], { cancelable: true, badge: '📸', confirmText: 'Post' }),
  confirm: () => Alert.alert('Delete this story?', 'It will be removed from your profile and Moments.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive' }]),
  info: () => Alert.alert('Story posted', 'Your story is live for 24 hours.'),
};

export default function PreviewApp() {
  const fonts = useAppFonts();
  useEffect(() => { if (fonts) { const t = setTimeout(() => SAMPLE_DIALOGS[params.get('dialog')]?.(), 600); return () => clearTimeout(t); } return undefined; }, [fonts]);
  if (!fonts) return null;
  return <SafeAreaProvider><UserProvider><NavigationContainer theme={NAVIGATION_THEME}>
    <Stack.Navigator initialRouteName={screen} screenOptions={STACK_SCREEN_OPTIONS}>
      <Stack.Screen name="MainTabs" component={MainTabNavigator} initialParams={tab ? { screen: tab } : undefined} />
      {SCREENS.map(([name, component, extra]) => <Stack.Screen key={name} name={name} component={component} initialParams={INITIAL[name]} {...(extra || {})} />)}
    </Stack.Navigator>
  </NavigationContainer>{params.get('incoming') ? <IncomingCallCard call={{ callId: 'c1', callerId: 'c1', ratePerMinute: 2500 }} navigation={{ navigate: () => {} }} /> : null}<DialogHost /></UserProvider></SafeAreaProvider>;
}
