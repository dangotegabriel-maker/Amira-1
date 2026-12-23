import React from 'react';
import { Keyboard, Platform } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
let mockUser;
jest.mock('../../context/UserContext', () => ({ useUser: () => ({ user: mockUser }) }));
jest.mock('../../context/MessageActivityContext', () => ({ useMessageActivity: () => ({ unread: 3 }) }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: (_t, key) => key === '__esModule' ? false : () => null }));
const { PersistentTabBar, activeTabFor, FULL_SCREEN_ROUTES } = require('../PersistentTabBar');

let events;
beforeEach(() => { jest.replaceProperty(Platform, 'OS', 'android'); mockUser = { uid: 'c', role: 'consumer' }; events = {}; jest.spyOn(Keyboard, 'addListener').mockImplementation((name, cb) => { events[name] = cb; return { remove: jest.fn() }; }); });
afterEach(() => jest.restoreAllMocks());

test('chat and Match pages keep a highlighted tab', () => {
  expect(activeTabFor('ChatDetail', false)).toBe('Messages');
  expect(activeTabFor('QuickMatchHistory', false)).toBe('Match');
  expect(activeTabFor('FindById', false)).toBe('Match');
  expect(activeTabFor('FindById', true)).toBe('Connect');
  expect(activeTabFor('UserProfile', false)).toBe('Home');
  expect(activeTabFor('UserProfile', true)).toBe('Connect');
  expect(activeTabFor('Settings', false)).toBe('Profile');
  expect(FULL_SCREEN_ROUTES.has('ChatDetail')).toBe(false);
  expect(FULL_SCREEN_ROUTES.has('VideoCall')).toBe(true);
});

test('tapping a tab returns to that tab and the bar hides while typing', () => {
  const navigation = { navigate: jest.fn() };
  const screen = render(<PersistentTabBar navigation={navigation} routeName="ChatDetail" />);
  expect(screen.getByLabelText('Chats').props.accessibilityState).toEqual({ selected: true });
  expect(screen.getByText('3')).toBeTruthy();
  fireEvent.press(screen.getByLabelText('Match'));
  expect(navigation.navigate).toHaveBeenCalledWith('MainTabs', { screen: 'Match' });
  act(() => events.keyboardDidShow());
  expect(screen.queryByTestId('persistent-tab-bar')).toBeNull();
  act(() => events.keyboardDidHide());
  expect(screen.getByTestId('persistent-tab-bar')).toBeTruthy();
});
