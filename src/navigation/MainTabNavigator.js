import React from 'react';
import { StyleSheet, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Activity, Home, MessageCircle, Search, Radio, User } from 'lucide-react-native';
import { useMessageActivity } from '../context/MessageActivityContext';
import { unreadBadge } from '../utils/messageActivity';

import HomeScreen from '../screens/main/HomeScreen';
import ExploreScreen from '../screens/main/ExploreScreen';
import MessageHomeScreen from '../screens/main/MessageHomeScreen';
import MyProfileScreen from '../screens/main/MyProfileScreen';
import HostDashboardScreen from '../screens/host/HostDashboardScreen';
import HostActivityScreen from '../screens/host/HostActivityScreen';
import { useUser } from '../context/UserContext';
import { isApprovedHost } from '../models/userModel';
import { COLORS } from '../theme/COLORS';

const Tab = createBottomTabNavigator();

// Swipe Feed navigation: four icon tabs on a black bar. The active tab is
// white with a small pink dot; call, gift and top up live on the feed itself.
const ICONS = { Home, Explore: Search, Connect: Radio, Activity, Messages: MessageCircle, Profile: User };
const LABELS = { Home: 'Feed', Explore: 'Explore', Connect: 'Live', Activity: 'Activity', Messages: 'Chats', Profile: 'Me' };

const MainTabNavigator = () => {
  const { unread } = useMessageActivity();
  const { user } = useUser();
  const approvedHost = isApprovedHost(user);

  return (
    <Tab.Navigator key={approvedHost ? "host" : "consumer"} initialRouteName={approvedHost ? "Connect" : "Home"}
      screenOptions={({ route }) => ({
        tabBarBadge: route.name === 'Messages' ? unreadBadge(unread) : undefined,
        tabBarAccessibilityLabel: LABELS[route.name],
        tabBarIcon: ({ color, focused }) => {
          const Icon = ICONS[route.name];
          return <View style={styles.icon}>{Icon ? <Icon color={color} size={26} strokeWidth={focused ? 2.6 : 2} /> : null}{focused ? <View style={styles.dot} /> : null}</View>;
        },
        tabBarShowLabel: false,
        tabBarActiveTintColor: '#FFFFFF',
        tabBarInactiveTintColor: '#7E7785',
        tabBarStyle: { backgroundColor: '#000000', borderTopColor: '#000000', height: 64 },
        tabBarBadgeStyle: { backgroundColor: COLORS.primary, fontSize: 10 },
        headerShown: false,
      })}
    >
      {approvedHost ? (
        <>
          <Tab.Screen name="Connect" component={HostDashboardScreen} />
          <Tab.Screen name="Activity" component={HostActivityScreen} />
          <Tab.Screen name="Messages" component={MessageHomeScreen} />
          <Tab.Screen name="Profile" component={MyProfileScreen} />
        </>
      ) : (
        <>
          <Tab.Screen name="Home" component={HomeScreen} />
          <Tab.Screen name="Explore" component={ExploreScreen} />
          <Tab.Screen name="Messages" component={MessageHomeScreen} />
          <Tab.Screen name="Profile" component={MyProfileScreen} />
        </>
      )}
    </Tab.Navigator>
  );
};

const styles = StyleSheet.create({
  icon: { alignItems: 'center', justifyContent: 'center', paddingTop: 6 },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: COLORS.primary, marginTop: 4 },
});

export default MainTabNavigator;
