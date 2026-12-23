import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { Activity, Home, MessageCircle, Sparkle, User } from 'lucide-react-native';
import { Text } from '../components/ThemedText';
import { Pressy, useInsets } from '../components/ui';
import { useMessageActivity } from '../context/MessageActivityContext';
import { useUser } from '../context/UserContext';
import { isApprovedHost } from '../models/userModel';
import { unreadBadge } from '../utils/messageActivity';
import { COLORS } from '../theme/COLORS';
import { recordWindowBottom } from '../utils/windowMetrics';

// The bottom tab bar, repeated under stack screens (a chat, a profile,
// settings pages) so people can always jump between tabs. It matches the
// real tab bar and hides while the keyboard is open, so the message box sits
// right on top of the keyboard.

const CONSUMER_TABS = [['Home', Home, 'Feed'], ['Match', Sparkle, 'Match'], ['Messages', MessageCircle, 'Chats'], ['Profile', User, 'Me']];
const HOST_TABS = [['Connect', Home, 'Live'], ['Activity', Activity, 'Activity'], ['Messages', MessageCircle, 'Chats'], ['Profile', User, 'Me']];

// Full-screen experiences keep the whole screen.
export const FULL_SCREEN_ROUTES = new Set(['MainTabs', 'VideoCall', 'StoryViewer']);
const MESSAGE_ROUTES = new Set(['ChatDetail']);
const MATCH_ROUTES = new Set(['QuickMatchHistory', 'FindById']);
const DISCOVERY_ROUTES = new Set(['UserProfile', 'Moments']);

export const activeTabFor = (routeName, host) => MESSAGE_ROUTES.has(routeName) ? 'Messages'
  : MATCH_ROUTES.has(routeName) ? (host ? 'Connect' : 'Match')
    : DISCOVERY_ROUTES.has(routeName) ? (host ? 'Connect' : 'Home')
      : 'Profile';

const useKeyboardOpen = () => {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setOpen(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setOpen(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  return open;
};

export const PersistentTabBar = ({ navigation, routeName }) => {
  const insets = useInsets();
  const { user } = useUser();
  const { unread } = useMessageActivity();
  const host = isApprovedHost(user);
  const active = activeTabFor(routeName, host);
  if (useKeyboardOpen()) return null;
  return <View testID="persistent-tab-bar" style={[styles.bar, { paddingBottom: insets.bottom, height: 64 + insets.bottom }]}>
    {(host ? HOST_TABS : CONSUMER_TABS).map(([name, Icon, label]) => {
      const on = name === active, badge = name === 'Messages' ? unreadBadge(unread) : undefined, color = on ? '#FFFFFF' : '#7D7682';
      return <Pressy key={name} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: on }} outerStyle={styles.slot} style={styles.tab}
        onPress={() => navigation.navigate('MainTabs', { screen: name })}>
        <Icon color={color} fill={on ? color : 'none'} size={24} strokeWidth={2.2} />
        {badge !== undefined ? <View style={styles.badge}><Text style={styles.badgeText}>{badge}</Text></View> : null}
      </Pressy>;
    })}
  </View>;
};

// Stack screenLayout: the screen above, the tab bar below.
export const withPersistentTabBar = ({ children, route, navigation }) => <TabBarLayout route={route} navigation={navigation}>{children}</TabBarLayout>;

const TabBarLayout = ({ children, route, navigation }) => {
  const insets = useInsets();
  const frame = useRef(null);
  // Remember where the window ends while the keyboard is closed; the chat
  // uses it to place the message box exactly on top of the keyboard.
  const record = () => { if (Keyboard.isVisible?.()) return; frame.current?.measureInWindow?.((_x, y, _w, h) => recordWindowBottom(y + h, insets.bottom)); };
  return <View ref={frame} collapsable={false} onLayout={record} style={styles.fill}>
    {/* The bar already clears the system navigation, so screens above it get no bottom inset. */}
    <SafeAreaInsetsContext.Provider value={{ ...insets, bottom: 0 }}>
      <View style={styles.fill}>{children}</View>
    </SafeAreaInsetsContext.Provider>
    <PersistentTabBar navigation={navigation} routeName={route.name} />
  </View>;
};

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: COLORS.background },
  bar: { flexDirection: 'row', backgroundColor: COLORS.background, borderTopColor: COLORS.border, borderTopWidth: 1, paddingTop: 10 },
  slot: { flex: 1 },
  tab: { alignItems: 'center', justifyContent: 'flex-start', height: 44 },
  badge: { position: 'absolute', top: -4, left: '55%', backgroundColor: COLORS.primary, borderRadius: 9, minWidth: 18, height: 18, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
});
