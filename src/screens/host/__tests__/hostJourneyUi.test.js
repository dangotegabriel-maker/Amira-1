const mockAuthenticatedSession = { isCurrent: () => true };
import React from 'react';
import { Alert } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
jest.setTimeout(30000);
let mockUser;
const mockJourney = { get: jest.fn(), acknowledgeLevelUp: jest.fn(() => Promise.resolve()), setCallRate: jest.fn() };
jest.mock('../../../context/UserContext', () => ({ useUser: () => ({ authenticatedSession: mockAuthenticatedSession, user: mockUser }) }));
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => true }));
jest.mock('../../../services/hostJourneyService', () => ({ hostJourneyService: mockJourney }));
const J = require('../../../../functions/src/hostJourneyDomain');
const Journey = require('../HostJourneyScreen').default;
const { buildRoad } = require('../HostJourneyScreen');
const HostGoalsRings = require('../../../components/HostGoalsRings').default;
const flush = async () => act(async () => { for (let i = 0; i < 12; i += 1) await Promise.resolve(); });
const T0 = Date.parse('2026-12-21T08:00:00Z');
const view = (stored, rate = 2500) => J.describe(stored, T0, rate);

beforeEach(() => { jest.clearAllMocks(); mockUser = { uid: 'h', hostStatus: { isApproved: true } }; });

test('Journey shows the road, today, the week, the rate and every level', async () => {
  mockJourney.get.mockResolvedValue(view({ hp: 2000, levelSeen: 4, startedAtMs: T0 - 30 * J.DAY_MS }));
  const screen = render(<Journey navigation={{ goBack: jest.fn() }} />); await flush();
  expect(screen.getByLabelText('You are here')).toBeTruthy();
  expect(screen.getByText('Today 0 / 5')).toBeTruthy();
  expect(screen.getByText('Be online 2 hours')).toBeTruthy();
  expect(screen.getByText('This week · paid call minutes')).toBeTruthy();
  expect(screen.getByText(/from 1,500 to 5,000 Credits a minute/)).toBeTruthy();
  expect(screen.getByText('All levels')).toBeTruthy();
  expect(screen.queryByText('Your first week')).toBeNull();
});

test('rate setter saves a rate inside the range', async () => {
  mockJourney.get.mockResolvedValue(view({ hp: 2000, levelSeen: 4, startedAtMs: T0 - 30 * J.DAY_MS }));
  mockJourney.setCallRate.mockResolvedValue({ rate: 3000 });
  const screen = render(<Journey navigation={{ goBack: jest.fn() }} />); await flush();
  fireEvent.press(screen.getByLabelText('Raise rate'));
  await act(async () => { fireEvent.press(screen.getByText('Save rate')); });
  await flush();
  expect(mockJourney.setCallRate).toHaveBeenCalledWith(3000);
});

test('a level-up shows once and is acknowledged on close', async () => {
  mockJourney.get.mockResolvedValue(view({ hp: 1700, levelSeen: 3, startedAtMs: T0 - 30 * J.DAY_MS }));
  const screen = render(<Journey navigation={{ goBack: jest.fn() }} />); await flush();
  expect(screen.getByText('LEVEL UP')).toBeTruthy();
  await act(async () => { fireEvent.press(screen.getByText('Nice!')); });
  expect(mockJourney.acknowledgeLevelUp).toHaveBeenCalled();
  expect(screen.queryByText('LEVEL UP')).toBeNull();
});

test('first week checklist shows for new hosts; errors offer a retry', async () => {
  mockJourney.get.mockResolvedValueOnce(view({ startedAtMs: T0 - J.DAY_MS }));
  let screen = render(<Journey navigation={{ goBack: jest.fn() }} />); await flush();
  expect(screen.getByText('Your first week')).toBeTruthy();
  expect(screen.getByText('Day 2 of 7')).toBeTruthy();
  screen.unmount();
  mockJourney.get.mockRejectedValueOnce(new Error('offline'));
  screen = render(<Journey navigation={{ goBack: jest.fn() }} />); await flush();
  expect(screen.getByText('Your goals could not load.')).toBeTruthy();
});

test('road places medals and the next streak milestone between levels', () => {
  const road = buildRoad(view({ hp: 2000, startedAtMs: T0 - 30 * J.DAY_MS }), 340);
  expect(road.stops.map((s) => s.level)).toEqual([3, 4, 5, 6]);
  expect(road.pegs.map((p) => p.key)).toEqual(['bronze', 'silver', 'gold', 'streak']);
  const top = buildRoad(view({ hp: 1e6 }), 340);
  expect(top.stops.map((s) => s.level)).toEqual([11, 12]);
  expect(top.pegs).toEqual([]);
});

test('rings card opens Journey', () => {
  const onPress = jest.fn();
  const screen = render(<HostGoalsRings journey={view({ hp: 100, startedAtMs: T0 - 30 * J.DAY_MS })} onPress={onPress} />);
  fireEvent.press(screen.getByLabelText('Open your goals'));
  expect(onPress).toHaveBeenCalled();
  expect(screen.getByText(/Lv 1 · 200 HP to 2/)).toBeTruthy();
});
