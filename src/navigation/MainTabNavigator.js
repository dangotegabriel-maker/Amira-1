import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Activity, Home, MessageCircle, Search, User } from 'lucide-react-native';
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
const ICONS = { Home, Explore: Search, Connect: Home, Activity, Messages: MessageCircle, Profile: User };
const LABELS = { Home: 'Feed', Explore: 'Explore', Connect: 'Live', Activity: 'Activity', Messages: 'Chats', Profile: 'Me' };

// Icons are filled when active and spring up slightly when chosen.
const TabIcon = ({ Icon, color, focused }) => {
  const v = useRef(new Animated.Value(focused ? 1 : 0)).current;
  useEffect(() => { Animated.spring(v, { toValue: focused ? 1 : 0, useNativeDriver: true, speed: 20, bounciness: 10 }).start(); }, [focused, v]);
  return <Animated.View style={[styles.icon, { transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.1] }) }] }]}>
    {Icon ? <Icon color={color} fill={focused ? color : 'none'} size={24} strokeWidth={2.2} /> : null}
  </Animated.View>;
};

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
          return <TabIcon Icon={Icon} color={color} focused={focused} />;
        },
        tabBarShowLabel: false,
        tabBarActiveTintColor: '#FFFFFF',
        tabBarInactiveTintColor: '#7D7682',
        tabBarStyle: { backgroundColor: COLORS.background, borderTopColor: COLORS.border, borderTopWidth: 1, height: 80, paddingTop: 10 },
        animation: 'shift',
        tabBarBadgeStyle: { backgroundColor: COLORS.primary, fontSize: 10, fontWeight: '800', minWidth: 18, height: 18, lineHeight: 17 },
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
  icon: { alignItems: 'center', justifyContent: 'center' },
});

export default MainTabNavigator;
