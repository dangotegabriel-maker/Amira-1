import React from 'react';
import { Alert } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';

const mockSave = jest.fn(), mockSaveGoogle = jest.fn(), mockTerminate = jest.fn(async () => undefined), mockToken = jest.fn();
jest.mock('lucide-react-native', () => new Proxy({}, { get: (_t, key) => key === '__esModule' ? false : () => null }));
jest.mock('../../../context/UserContext', () => ({ useUser: () => ({ terminateSession: mockTerminate }) }));
jest.mock('../../../services/firebaseService', () => ({ authService: { saveGuestLogin: (...a) => mockSave(...a), saveGuestWithGoogle: (...a) => mockSaveGoogle(...a) } }));
jest.mock('../../../hooks/useGoogleIdToken', () => ({ useGoogleIdToken: () => ({ configured: true, available: true, ready: true, getIdToken: () => mockToken() }) }));
const SaveLogin = require('../SaveLoginScreen').default;

beforeEach(() => { jest.clearAllMocks(); jest.spyOn(Alert, 'alert').mockImplementation(() => {}); });
afterEach(() => jest.restoreAllMocks());

test('saves an email and password, then offers to log out', async () => {
  mockSave.mockResolvedValue({});
  const screen = render(<SaveLogin navigation={{ goBack: jest.fn() }} route={{ params: { leaving: true } }} />);
  fireEvent.changeText(screen.getByPlaceholderText('you@example.com'), 'ken@example.com');
  fireEvent.changeText(screen.getByPlaceholderText('At least 8 characters'), 'password1');
  await act(async () => fireEvent.press(screen.getByText('Save login')));
  expect(mockSave).toHaveBeenCalledWith('ken@example.com', 'password1');
  const [title, , actions] = Alert.alert.mock.calls.at(-1);
  expect(title).toBe('Login saved');
  actions.find((a) => a.text === 'Log out now').onPress();
  expect(mockTerminate).toHaveBeenCalledTimes(1);
});

test('saves with Google', async () => {
  mockToken.mockResolvedValue('token'); mockSaveGoogle.mockResolvedValue({});
  const goBack = jest.fn();
  const screen = render(<SaveLogin navigation={{ goBack }} />);
  await act(async () => fireEvent.press(screen.getByText('Save with Google')));
  expect(mockSaveGoogle).toHaveBeenCalledWith('token');
  expect(goBack).toHaveBeenCalled();
});

test('explains a taken email and keeps the guest signed in', async () => {
  mockSave.mockRejectedValue(Object.assign(new Error('x'), { code: 'auth/email-already-in-use' }));
  const screen = render(<SaveLogin route={{ params: { leaving: true } }} />);
  await act(async () => fireEvent.press(screen.getByText('Save login')));
  expect(Alert.alert).toHaveBeenLastCalledWith('Not saved', expect.stringContaining('already has an Amira account'));
  expect(mockTerminate).not.toHaveBeenCalled();
});

test('logging out without saving warns first', () => {
  const screen = render(<SaveLogin route={{ params: { leaving: true } }} />);
  fireEvent.press(screen.getByText('Log out without saving'));
  const [title, , actions] = Alert.alert.mock.calls.at(-1);
  expect(title).toBe('Log out without saving?');
  actions.find((a) => a.text === 'Log out anyway').onPress();
  expect(mockTerminate).toHaveBeenCalledTimes(1);
});
