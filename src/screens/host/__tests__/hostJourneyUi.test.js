const mockAuthenticatedSession = { isCurrent: () => true };
import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
jest.setTimeout(30000);
let mockUser;
const mockJourney = { get: jest.fn(), acknowledgeLevelUp: jest.fn(() => Promise.resolve()), openChest: jest.fn(), league: jest.fn() };
const mockPush = { preferences: jest.fn(() => Promise.resolve({ muted: {}, hasToken: true })), setMuted: jest.fn(() => Promise.resolve()) };
jest.mock('../../../context/UserContext', () => ({ useUser: () => ({ authenticatedSession: mockAuthenticatedSession, user: mockUser }) }));
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => true }));
jest.mock('../../../services/hostJourneyService', () => ({ hostJourneyService: mockJourney }));
jest.mock('../../../services/pushService', () => ({ pushService: mockPush, HOST_REMINDER_TYPES: [{ type: 'host_streak', label: 'Streak about to end' }] }));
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
  expect(screen.getByText(/charge 1,500 to 5,000/)).toBeTruthy();
  expect(screen.getByText('All levels')).toBeTruthy();
  expect(screen.queryByText('Your first week')).toBeNull();
});

test('rate card opens the call rate screen', async () => {
  mockJourney.get.mockResolvedValue(view({ hp: 2000, levelSeen: 4, startedAtMs: T0 - 30 * J.DAY_MS }));
  const navigation = { goBack: jest.fn(), navigate: jest.fn() };
  const screen = render(<Journey navigation={navigation} />); await flush();
  fireEvent.press(screen.getByLabelText('Change call rate'));
  expect(navigation.navigate).toHaveBeenCalledWith('HostCallRate');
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

describe('Phase 2', () => {
  const ready = { hp: 2000, levelSeen: 4, startedAtMs: T0 - 30 * J.DAY_MS, today: { dateKey: J.dateKey(T0), done: ['online2h', 'answer3', 'reply10'] } };
  test('a ready chest opens and shows its prize; odds are listed', async () => {
    mockJourney.get.mockResolvedValue(view(ready));
    mockJourney.openChest.mockResolvedValue({ result: { prize: 'credits', credits: 1300 }, chests: [] });
    const screen = render(<Journey navigation={{ goBack: jest.fn() }} />); await flush();
    expect(screen.getByText('Ready to open!')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByText('Open')); }); await flush();
    expect(mockJourney.openChest).toHaveBeenCalledWith('daily');
    expect(screen.getByText('+1,300 bonus Credits')).toBeTruthy();
    expect(screen.getByText('Added to your Earnings.')).toBeTruthy();
  });
  test('weekly bonus, league, trophy wall and reminders show on Journey', async () => {
    mockJourney.get.mockResolvedValue(view(ready));
    const navigation = { goBack: jest.fn(), navigate: jest.fn() };
    const screen = render(<Journey navigation={navigation} />); await flush();
    expect(screen.getByText('Weekly bonus')).toBeTruthy();
    expect(screen.getByText('Trophy wall')).toBeTruthy();
    expect(screen.getByText('🛡️ 1 shield')).toBeTruthy();
    expect(screen.getByLabelText('Streak about to end')).toBeTruthy();
    await act(async () => { fireEvent(screen.getByLabelText('Streak about to end'), 'valueChange', false); });
    expect(mockPush.setMuted).toHaveBeenCalledWith('host_streak', true);
    fireEvent.press(screen.getByLabelText('Open weekly league'));
    expect(navigation.navigate).toHaveBeenCalledWith('HostLeague');
  });
  test('league lists hosts with prizes and marks you', async () => {
    const League = require('../HostLeagueScreen').default;
    mockJourney.league.mockResolvedValue({ weekKey: '2026-12-21', country: 'GH', rank: 'STAR', endsAtMs: Date.now() + 50 * 3600000,
      rows: [{ position: 1, uid: 'a', name: 'Ama', hp: 300 }, { position: 2, uid: 'h', name: 'Me', hp: 200, me: true }],
      me: { position: 2, hp: 200 }, prizes: [10000, 6000, 3000], topSpotlight: 10, spotlightMinutes: 60, minHosts: 5 });
    const screen = render(<League navigation={{ goBack: jest.fn() }} />); await flush();
    expect(screen.getByText('Star league · GH')).toBeTruthy();
    expect(screen.getByText('You')).toBeTruthy();
    expect(screen.getByText('10,000 Credits + 👑')).toBeTruthy();
  });
  test('host cards show a crown, Spotlight or flame; Spotlight lifts For You', () => {
    const { perkBadge } = require('../../../components/HostCard');
    const now = Date.now();
    expect(perkBadge({ journeyPerks: { crownUntilMs: now + 1000 } }, now).text).toBe('👑');
    expect(perkBadge({ journeyPerks: { spotlightUntilMs: now + 1000 } }, now).text).toBe('✨ Spotlight');
    expect(perkBadge({ journeyPerks: { flame: true, spotlightUntilMs: now - 1 } }, now).text).toBe('🔥');
    expect(perkBadge({}, now)).toBeNull();
  });
});
