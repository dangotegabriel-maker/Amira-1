import React from 'react';
import { STACK_SCREEN_OPTIONS } from './stackOptions';
import { chatRouteId } from './routeSafety';
import IncomingCallListener from '../components/IncomingCallListener';
import PushRegistrar from '../components/PushRegistrar';
import { TouchableOpacity, View } from 'react-native';
import { Text } from '../components/ThemedText';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { MessageActivityProvider } from '../context/MessageActivityContext';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useUser } from '../context/UserContext';

// Onboarding Screens
import LoginScreen from '../screens/onboarding/LoginScreen';
import MatchScreen from '../screens/main/MatchScreen';
import SignUpScreen from '../screens/onboarding/SignUpScreen';
import ForgotPasswordScreen from '../screens/onboarding/ForgotPasswordScreen';
import NameSetupScreen from '../screens/onboarding/NameSetupScreen';
import BirthdaySetupScreen from '../screens/onboarding/BirthdaySetupScreen';
import GenderSetupScreen from '../screens/onboarding/GenderSetupScreen';

// Main App Screens
import MainTabNavigator from './MainTabNavigator';
import { FULL_SCREEN_ROUTES, withPersistentTabBar } from './PersistentTabBar';
import ChatDetailScreen from '../screens/main/ChatDetailScreen';
import UserProfileScreen from '../screens/main/UserProfileScreen';
import VideoCallScreen from '../screens/main/VideoCallScreen';
import WalletScreen from '../screens/main/WalletScreen';
import MyLevelScreen from '../screens/main/MyLevelScreen';
import RewardsScreen from '../screens/main/RewardsScreen';
import QuickMatchHistoryScreen from '../screens/main/QuickMatchHistoryScreen';
import FindByIdScreen from '../screens/main/FindByIdScreen';
import TermsPrivacyScreen from '../screens/main/TermsPrivacyScreen';
import VIPStoreScreen from '../screens/main/VIPStoreScreen';
import SettingsScreen from '../screens/main/SettingsScreen';
import EditProfileScreen from '../screens/main/EditProfileScreen';
import RechargeHubScreen from '../screens/main/RechargeHubScreen';
import LeaderboardScreen from '../screens/main/LeaderboardScreen';
import GiftLedgerScreen from '../screens/main/GiftLedgerScreen';
import ContactsScreen from '../screens/main/ContactsScreen';
import CommunityGuidelinesScreen from '../screens/main/CommunityGuidelinesScreen';
import CallSummaryScreen from '../screens/main/CallSummaryScreen';
import HelpSupportScreen from '../screens/main/HelpSupportScreen';
import PaymentScreen from '../screens/main/PaymentScreen';
import PaymentMethodScreen from '../screens/main/PaymentMethodScreen';
import StoryViewerScreen from '../screens/main/StoryViewerScreen';
import MomentsScreen from '../screens/main/MomentsScreen';
import SaveLoginScreen from '../screens/main/SaveLoginScreen';
import ManageGalleryScreen from '../screens/host/ManageGalleryScreen';
import HostCallRateScreen from '../screens/host/HostCallRateScreen';
import MyStoriesScreen from '../screens/main/MyStoriesScreen';
import ChatLanguageScreen from '../screens/main/ChatLanguageScreen';
import ChangePasswordScreen from '../screens/main/ChangePasswordScreen';
import CountrySetupScreen from '../screens/onboarding/CountrySetupScreen';
import HostApplicationScreen from '../screens/host/HostApplicationScreen';
import FollowingScreen from '../screens/main/FollowingScreen';
import HostEarningsScreen from '../screens/host/HostEarningsScreen';
import HostVisitorsScreen from '../screens/host/HostVisitorsScreen';
import HostJourneyScreen from '../screens/host/HostJourneyScreen';
import HostLeagueScreen from '../screens/host/HostLeagueScreen';
import WhoViewedMeScreen from '../screens/main/WhoViewedMeScreen';
import VipInfoScreen from '../screens/main/VipInfoScreen';
import InviteEarnScreen from '../screens/main/InviteEarnScreen';
import BlockedUsersScreen from '../screens/main/BlockedUsersScreen';
import { getRequiredProfileStep, isProfileActuallyComplete, isApprovedHost } from '../models/userModel';

const Stack = createNativeStackNavigator();

const RootNavigator = () => {
  const { user, loading, bootstrapStatus, retryProfile, authenticatedSession } = useUser();

  if (loading) return null;
  if (bootstrapStatus === 'profile_error') return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <Text accessibilityRole="alert">We couldn't load your profile. Please try again.</Text>
      <TouchableOpacity accessibilityRole="button" onPress={retryProfile} style={{ padding: 16 }}>
        <Text>Try again</Text>
      </TouchableOpacity>
    </View>
  );

  const approvedHost = isApprovedHost(user);
  const nextProfileScreen = getRequiredProfileStep(user);
  const isProfileComplete = isProfileActuallyComplete(user);

  return (
    <SafeAreaProvider key={authenticatedSession?.key || 'signed-out'}><MessageActivityProvider><PushRegistrar enabled={isProfileComplete} uid={user?.uid} host={approvedHost} /><IncomingCallListener enabled={isProfileComplete}><Stack.Navigator
      screenOptions={STACK_SCREEN_OPTIONS}
      screenLayout={(props) => user && isProfileComplete && !FULL_SCREEN_ROUTES.has(props.route.name) ? withPersistentTabBar(props) : props.children}
    >
      {!user ? (
        <>
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="SignUp" component={SignUpScreen} />
          <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
          <Stack.Screen name="LegalTerms" component={TermsPrivacyScreen} options={{ headerShown: true, title: 'Terms and privacy' }} />
          <Stack.Screen name="LegalCommunity" component={CommunityGuidelinesScreen} options={{ headerShown: true, title: 'Community rules' }} />
        </>
      ) : !isProfileComplete ? (
        <Stack.Group key={nextProfileScreen || 'profile-completion'}>
          <Stack.Screen name={nextProfileScreen || 'NameSetup'} component={
            nextProfileScreen === 'NameSetup' ? NameSetupScreen
              : nextProfileScreen === 'BirthdaySetup' ? BirthdaySetupScreen
                : nextProfileScreen === 'GenderSetup' ? GenderSetupScreen
                  : nextProfileScreen === 'CountrySetup' ? CountrySetupScreen
                  : NameSetupScreen
          } />
        </Stack.Group>
      ) : (
        <Stack.Group navigationKey={`${user.uid}:${approvedHost ? 'host' : 'consumer'}`}>
          <Stack.Screen name="MainTabs" component={MainTabNavigator} />
          <Stack.Screen name="ChatDetail" component={ChatDetailScreen} getId={chatRouteId} options={{ headerShown: true, title: 'Chat' }} />
          <Stack.Screen name="UserProfile" component={UserProfileScreen} getId={chatRouteId} />
          <Stack.Screen name="VideoCall" component={VideoCallScreen} />
          {!approvedHost && <Stack.Screen name="Wallet" component={WalletScreen} options={{ headerShown: true, title: 'Wallet' }} />}
          {!approvedHost && <Stack.Screen name="MyLevel" component={MyLevelScreen} options={{headerShown:true,title:'My level'}} />}
          {!approvedHost && <Stack.Screen name="Rewards" component={RewardsScreen} options={{ headerShown: true, title: 'Rewards and tasks' }} />}
          {!approvedHost && <Stack.Screen name="Match" component={MatchScreen} options={{ animation: 'fade_from_bottom' }} />}
          {!approvedHost && <Stack.Screen name="QuickMatchHistory" component={QuickMatchHistoryScreen} options={{ headerShown: true, title: 'Match history' }} />}
          {!approvedHost && <Stack.Screen name="VIPStore" component={VIPStoreScreen} options={{ headerShown: true, title: 'VIP store' }} />}
          <Stack.Screen name="Settings" component={SettingsScreen} options={{ headerShown: true, title: 'Settings' }} />
          <Stack.Screen name="EditProfile" component={EditProfileScreen} />
          {!approvedHost && <Stack.Screen name="RechargeHub" component={RechargeHubScreen} />}
          {!approvedHost && <Stack.Screen name="PaymentMethod" component={PaymentMethodScreen} />}
          {!approvedHost && <Stack.Screen name="Payment" component={PaymentScreen} />}
          <Stack.Screen name="StoryViewer" component={StoryViewerScreen} />
          <Stack.Screen name="Moments" component={MomentsScreen} options={{ headerShown: true, title: 'Moments' }} />
          <Stack.Screen name="SaveLogin" component={SaveLoginScreen} options={{ headerShown: true, title: 'Save your login' }} />
          <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} options={{ headerShown: true, title: 'Password' }} />
          <Stack.Screen name="ChatLanguage" component={ChatLanguageScreen} options={{ headerShown: true, title: 'Chat language' }} />
          {isApprovedHost(user) && <Stack.Screen name="HostJourney" component={HostJourneyScreen} />}
          {isApprovedHost(user) && <Stack.Screen name="HostLeague" component={HostLeagueScreen} />}
          {isApprovedHost(user) && <Stack.Screen name="ManageGallery" component={ManageGalleryScreen} options={{ headerShown: true, title: 'My gallery' }} />}
          {isApprovedHost(user) && <Stack.Screen name="HostCallRate" component={HostCallRateScreen} options={{ headerShown: true, title: 'Call rate' }} />}
          {isApprovedHost(user) && <Stack.Screen name="MyStories" component={MyStoriesScreen} options={{ headerShown: true, title: 'Stories and Moments' }} />}
          <Stack.Screen name="Leaderboard" component={LeaderboardScreen} options={{ headerShown: true, title: approvedHost ? 'Top supporters' : 'Supporters' }} />
          <Stack.Screen name="Contacts" component={ContactsScreen} options={{ headerShown: true, title: 'Contacts' }} />
          <Stack.Screen name="TermsPrivacy" component={TermsPrivacyScreen} options={{ headerShown: true, title: 'Terms and privacy' }} />
          <Stack.Screen name="FindById" component={FindByIdScreen} options={{ headerShown: true, title: 'Find by Amira ID' }} />
          <Stack.Screen name="CommunityGuidelines" component={CommunityGuidelinesScreen} options={{ headerShown: true, title: 'Community rules' }} />
          <Stack.Screen name="GiftLedger" component={GiftLedgerScreen} options={{ headerShown: false }} />
          <Stack.Screen name="CallSummary" component={CallSummaryScreen} />
          <Stack.Screen name="HelpSupport" component={HelpSupportScreen} options={{ headerShown: true, title: 'Help and support' }} />
          {!approvedHost && <Stack.Screen name="HostApplication" component={HostApplicationScreen} />}
          <Stack.Screen name="FollowingList" component={FollowingScreen} options={{ headerShown: true, title: 'Following' }} />
          {isApprovedHost(user) && <Stack.Screen name="HostEarnings" component={HostEarningsScreen} options={{ headerShown: true, title: 'Earnings' }} />}
          {approvedHost && <Stack.Screen name="HostVisitors" component={HostVisitorsScreen} options={{ headerShown: true, title: 'Profile visitors' }} />}
          {!approvedHost && <Stack.Screen name="WhoViewedMe" component={WhoViewedMeScreen} options={{ headerShown: true, title: 'Who viewed me' }} />}
          {!approvedHost && <Stack.Screen name="VipInfo" component={VipInfoScreen} options={{ headerShown: true, title: 'Amira VIP' }} />}
          <Stack.Screen name="InviteEarn" component={InviteEarnScreen} options={{ headerShown: true, title: 'Invite and earn' }} />
          <Stack.Screen name="BlockedUsers" component={BlockedUsersScreen} options={{ headerShown: true, title: 'Blocked people' }} />
        </Stack.Group>
      )}
    </Stack.Navigator></IncomingCallListener></MessageActivityProvider></SafeAreaProvider>
  );
};

export default RootNavigator;
