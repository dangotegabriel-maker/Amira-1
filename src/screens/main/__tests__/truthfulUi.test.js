const mockAuthenticatedSession = { isCurrent: () => true };
import React from 'react';
import fs from 'fs';
import path from 'path';
import { Alert } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';

const mockTerminateSession = jest.fn(async () => undefined);
jest.mock('lucide-react-native',()=>new Proxy({},{get:(_t,key)=>key==='__esModule'?false:()=>null}));
jest.mock('../../../context/UserContext', () => ({ useUser: () => ({authenticatedSession:mockAuthenticatedSession, terminateSession: mockTerminateSession }) }));
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => false }));
jest.mock('../../../components/AmiraIdentity', () => ({ AmiraIdentity: () => null }));
jest.mock('../../../services/profileViewService', () => ({ profileViewService: {} }));
jest.mock('../../../services/socialHubService', () => ({ socialHubService: { deletionStatus: async () => ({ status: 'none' }) } }));
jest.mock('../../../services/supportService', () => ({ SUPPORT_CATEGORIES: [], validateTicket: () => '', supportService: {} }));
jest.mock('../../../services/hostApplicationService', () => ({ hostApplicationService: {} }));
const mockProfileUpdate = jest.fn(async () => ({ success: true }));
jest.mock('../../../services/firebaseService', () => ({ dbService: { updateUserProfile: (...args) => mockProfileUpdate(...args) } }));
const mockReferral = { summary: jest.fn(), apply: jest.fn() };
jest.mock('../../../services/referralService', () => ({ referralService: mockReferral }));

const Moments = require('../MomentsScreen').default;
const InviteEarn = require('../InviteEarnScreen').default;
const Settings = require('../SettingsScreen').default;
const MyProfile = require('../MyProfileScreen').default;
const { translationService } = require('../../../services/translationService');
const source = file => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');

beforeEach(() => jest.clearAllMocks());

describe('truthful Moments state', () => {
  test('renders the routed destination with an availability explanation', () => {
    const screen = render(<Moments />);
    expect(screen.getByLabelText('Moments unavailable')).toBeTruthy();
    expect(screen.getByText('Moments are not available yet')).toBeTruthy();
    expect(screen.getByText('Moments from Hosts will appear here when this feature becomes available.')).toBeTruthy();
  });

  test('contains no people, feed, fake engagement, media, Storage, or backend call', () => {
    const text = source('MomentsScreen.js');
    for (const forbidden of ['mockPosts', 'unsplash.com', 'Jessica', 'Emma', 'Sophia', 'Olivia', 'Heart', 'MessageCircle', 'Share2', 'firebase/storage', 'mediaService']) expect(text).not.toContain(forbidden);
  });
});

describe('Invite and Earn', () => {
  test('shows the real code and counts from the server, and shares the code', async () => {
    mockReferral.summary.mockResolvedValue({ code: 'AMR-111111', rewardCredits: 50, invited: 2, rewarded: 1, earnedCredits: 50, canEnterCode: false, enteredCode: null });
    const screen = render(<InviteEarn />);
    await act(async () => {});
    expect(screen.getByText('AMR-111111')).toBeTruthy();
    expect(screen.getByText('Joined')).toBeTruthy();
    expect(screen.queryByLabelText("Friend's Amira ID")).toBeNull();
    const share = jest.spyOn(require('react-native').Share, 'share').mockResolvedValue({});
    fireEvent.press(screen.getByLabelText('Share invite'));
    expect(share.mock.calls[0][0].message).toContain('AMR-111111');
    screen.unmount();
  });

  test('a new member can add a friend code', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockReferral.summary.mockResolvedValue({ code: 'AMR-333333', rewardCredits: 50, invited: 0, rewarded: 0, earnedCredits: 0, canEnterCode: true, enteredCode: null });
    mockReferral.apply.mockResolvedValue({ status: 'pending' });
    const screen = render(<InviteEarn />);
    await act(async () => {});
    fireEvent.changeText(screen.getByLabelText("Friend's Amira ID"), 'AMR-111111');
    await act(async () => fireEvent.press(screen.getByLabelText('Add invite code')));
    expect(mockReferral.apply).toHaveBeenCalledWith('AMR-111111');
    expect(Alert.alert).toHaveBeenCalledWith('Invite code added', expect.any(String));
    screen.unmount();
  });
});

describe('truthful Settings', () => {
  test('routes Block List to the existing Blocked Users screen', () => {
    const navigation = { navigate: jest.fn(), reset: jest.fn() };
    const screen = render(<Settings navigation={navigation} />);
    fireEvent.press(screen.getByLabelText('Open Blocked Users'));
    expect(navigation.navigate).toHaveBeenCalledWith('BlockedUsers');
  });

  test('Update Phone Number is visibly and accessibly disabled', () => {
    const screen = render(<Settings navigation={{ navigate: jest.fn(), reset: jest.fn() }} />);
    const row = screen.getByLabelText('Update Phone Number, not available yet');
    expect(row.props.accessibilityState).toEqual({ disabled: true });
    expect(screen.getAllByText('Not available yet').length).toBe(1);
  });

  test('Do not disturb saves the choice and Terms and Privacy opens', async () => {
    const navigation = { navigate: jest.fn(), reset: jest.fn() };
    const screen = render(<Settings navigation={navigation} />);
    await act(async () => fireEvent(screen.getByLabelText('Do not disturb'), 'valueChange', true));
    expect(mockProfileUpdate).toHaveBeenCalledWith(undefined, { doNotDisturb: true });
    fireEvent.press(screen.getByLabelText('Terms and Privacy'));
    expect(navigation.navigate).toHaveBeenCalledWith('TermsPrivacy');
  });

  test('Password opens Change Password', () => {
    const navigation = { navigate: jest.fn(), reset: jest.fn() };
    const screen = render(<Settings navigation={navigation} />);
    fireEvent.press(screen.getByLabelText('Password'));
    expect(navigation.navigate).toHaveBeenCalledWith('ChangePassword');
  });

  test('does not present Invisible Mode, language, or notification controls', () => {
    const screen = render(<Settings navigation={{ navigate: jest.fn(), reset: jest.fn() }} />);
    for (const text of ['Invisible Mode', 'Preferred Language', 'Automatic Translation', 'Push Notifications']) expect(screen.queryByText(text)).toBeNull();
  });

  test('preserves logout and authentication cleanup', async () => {
    const navigation = { navigate: jest.fn(), reset: jest.fn() };
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, actions) => actions.find(action => action.text === 'Logout').onPress());
    const screen = render(<Settings navigation={navigation} />);
    await act(async () => fireEvent.press(screen.getByLabelText('Logout')));
    expect(mockTerminateSession).toHaveBeenCalledTimes(1);
    expect(navigation.reset).not.toHaveBeenCalled();
    alert.mockRestore();
  });

  test('reports Firebase logout failure without presenting a signed-out transition', async () => {
    const failure = new Error('auth sign-out failed');
    mockTerminateSession.mockRejectedValueOnce(failure);
    const navigation = { navigate: jest.fn(), reset: jest.fn() };
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((title, _message, actions) => {
      if (title === 'Logout') return actions.find(action => action.text === 'Logout').onPress();
      return undefined;
    });
    const screen = render(<Settings navigation={navigation} />);
    await act(async () => fireEvent.press(screen.getByLabelText('Logout')));
    await act(async () => Promise.resolve());
    expect(Alert.alert).toHaveBeenCalledWith('Unable to log out', 'Your account is still signed in. Please try again.');
    expect(navigation.reset).not.toHaveBeenCalled();
    alert.mockRestore();
  });
});

test('My Profile catches shared termination failure without navigating or signing out independently', async () => {
  mockTerminateSession.mockRejectedValueOnce(new Error('auth sign-out failed'));
  const navigation = { navigate: jest.fn(), reset: jest.fn(), replace: jest.fn(), dispatch: jest.fn() };
  const alert = jest.spyOn(Alert, 'alert').mockImplementation((title, _message, actions) => {
    if (title === 'Log out') return actions.find(action => action.text === 'Log out').onPress();
    return undefined;
  });
  try {
    const screen = render(<MyProfile navigation={navigation} />);
    await act(async () => fireEvent.press(screen.getByText('Log out')));
    expect(mockTerminateSession).toHaveBeenCalledTimes(1);
    expect(alert).toHaveBeenCalledWith('Unable to log out', 'Your account is still signed in. Please try again.');
    for (const action of Object.values(navigation)) expect(action).not.toHaveBeenCalled();
    expect(source('MyProfileScreen.js')).not.toMatch(/authService\.signOut|firebaseSignOut|socketService\.disconnect/);
  } finally {
    alert.mockRestore();
  }
});

describe('translation safety', () => {
  test('fails closed instead of manufacturing translated text', async () => {
    await expect(translationService.translateMessage('hey good', 'es')).rejects.toMatchObject({ code: 'translation/unavailable' });
  });

  test('production Chat does not import or invoke the legacy translation boundary', () => {
    const chat = fs.readFileSync(path.resolve(__dirname, '..', 'ChatDetailScreen.js'), 'utf8');
    expect(chat).not.toMatch(/translationService|translateMessage|translated label/i);
  });
});


test('Profile credit history and VIP status are reachable',()=>{
 const navigation={navigate:jest.fn()};
 const profile=render(<MyProfile navigation={navigation}/>);
 fireEvent.press(profile.getByLabelText('Credit history'));
 expect(navigation.navigate).toHaveBeenCalledWith('Wallet');profile.unmount();
 const VipInfo=require('../VipInfoScreen').default;
 const vip=render(<VipInfo navigation={navigation}/>);
 fireEvent.press(vip.getByText('View VIP status'));
 expect(navigation.navigate).toHaveBeenCalledWith('VIPStore');
});

test('support FAQ expands in place and safety opens the community rules',()=>{
 const Support=require('../HelpSupportScreen').default,navigation={navigate:jest.fn()};
 const screen=render(<Support navigation={navigation}/>);
 expect(screen.queryByText(/Ringing time is never charged/)).toBeNull();
 fireEvent.press(screen.getByText('How are video calls charged?'));
 expect(screen.getByText(/Ringing time is never charged/)).toBeTruthy();
 fireEvent.press(screen.getByText('Community rules and safety tips'));
 expect(navigation.navigate).toHaveBeenCalledWith('CommunityGuidelines');
});

test('OTP direct entry without params explains unavailability and returns to sign in',()=>{
 const OTP=require('../../onboarding/OTPScreen').default,navigation={reset:jest.fn()};
 const screen=render(<OTP navigation={navigation}/>);
 expect(screen.getByText('Phone sign-in unavailable')).toBeTruthy();
 fireEvent.press(screen.getByText('Back to sign in'));
 expect(navigation.reset).toHaveBeenCalledWith({index:0,routes:[{name:'Login'}]});
});
