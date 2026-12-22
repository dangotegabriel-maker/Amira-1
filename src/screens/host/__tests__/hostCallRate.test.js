import React from 'react';
import { Alert } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
const mockGet = jest.fn(), mockSet = jest.fn();
jest.mock('lucide-react-native', () => new Proxy({}, { get: (_t, key) => key === '__esModule' ? false : () => null }));
jest.mock('../../../context/UserContext', () => ({ useUser: () => ({ user: { role: 'host', hostStatus: { isApproved: true, verificationStatus: 'approved' }, hostProfile: { videoRateCredits: 2500 } }, refreshUser: jest.fn() }) }));
const mockCurrent = () => true;
jest.mock('../../../hooks/useSessionGuard', () => ({ useSessionGuard: () => mockCurrent }));
jest.mock('../../../models/userModel', () => ({ isApprovedHost: () => true }));
jest.mock('../../../services/hostConnectService', () => ({ hostConnectService: { callRate: (...a) => mockGet(...a), setCallRate: (...a) => mockSet(...a) } }));
const Screen = require('../HostCallRateScreen').default;
const flush = async () => act(async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); });
beforeEach(() => { jest.spyOn(Alert, 'alert').mockImplementation(() => {}); mockGet.mockResolvedValue({ ratePerMinute: 2500, options: [1000, 2500, 5000, 10000] }); mockSet.mockImplementation(async (rate) => ({ ratePerMinute: rate })); });
test('a Host sees their current rate and saves a new one from the listed options', async () => {
  const screen = render(<Screen />); await flush();
  expect(screen.getByText('Current')).toBeTruthy(); expect(screen.getByText('Pick a new rate')).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByLabelText('5000 Credits per minute')));
  await act(async () => fireEvent.press(screen.getByText('Save 5,000 per minute'))); await flush();
  expect(mockSet).toHaveBeenCalledWith(5000);
  expect(Alert.alert.mock.calls[0][0]).toBe('Call rate saved');
});
test('rates above the rank show the level that unlocks them', async () => {
  mockGet.mockResolvedValue({ ratePerMinute: 2500, options: [1000, 1500, 2000, 2500], locked: [{ rate: 5000, level: 4 }, { rate: 10000, level: 10 }], range: { min: 1000, max: 2500 }, rank: 'Rising', level: 2 });
  const screen = render(<Screen />); await flush();
  expect(screen.getByText(/Level 2 · Rising rank/)).toBeTruthy();
  expect(screen.getByLabelText('10000 Credits per minute, unlocks at Level 10')).toBeTruthy();
  expect(screen.getByText('🔒 Level 4')).toBeTruthy();
});
