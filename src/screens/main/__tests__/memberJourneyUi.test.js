const mockAuthenticatedSession = { isCurrent: () => true };
import React from 'react';
import { Alert } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
jest.setTimeout(30000);
let mockUser;
const mockJourney = { get: jest.fn(), claimGift: jest.fn(), acknowledgeLevelUp: jest.fn(() => Promise.resolve()) };
const mockLevels = { claim: jest.fn() };
jest.mock('../../../context/UserContext', () => ({ useUser: () => ({ authenticatedSession: mockAuthenticatedSession, user: mockUser }) }));
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => true }));
jest.mock('../../../services/memberJourneyService', () => ({ memberJourneyService: mockJourney }));
jest.mock('../../../services/levelService', () => ({ levelService: mockLevels }));
jest.mock('../../../services/hostJourneyService', () => ({ hostJourneyService: {} }));
const mockMute = jest.fn(async () => {});
jest.mock('../../../services/pushService', () => ({ HOST_REMINDER_TYPES: [{ type: 'host_streak', label: 'Host only' }], MEMBER_REMINDER_TYPES: [{ type: 'member_reward', label: 'Gifts waiting for you' }], pushService: { preferences: async () => ({ muted: {}, hasToken: true }), setMuted: (...a) => mockMute(...a), register: async () => {}, onOpen: () => () => {} } }));
const J = require('../../../../functions/src/memberJourneyDomain'), L = require('../../../../functions/src/levelDomain');
const { default: Journey, levelPerk, memberRoad } = require('../MemberJourneyScreen');
const { default: MemberGoalsCard, JourneyPill, memberRings } = require('../../../components/MemberGoalsCard');
const flush = async () => act(async () => { for (let i = 0; i < 12; i += 1) await Promise.resolve(); });
const T0 = Date.parse('2026-12-23T08:00:00Z'), OLD = { startedAtMs: T0 - 60 * J.DAY_MS };
const view = (stored = OLD, account = {}, claimed = []) => { const level = L.progress(account); return J.describe(stored, T0, { level, thresholds: L.STARTER_THRESHOLDS,
  milestones: Object.entries(L.STARTER_MILESTONES).map(([n, reward]) => ({ level: Number(n), reward, claimed: claimed.includes(Number(n)), eligible: level.level >= Number(n) && !claimed.includes(Number(n)) })) }); };
const CHEST = { id: 'chest_2026-12-23', title: 'Daily chest', reward: { freeMessages: 1 } };

beforeEach(() => { jest.clearAllMocks(); mockUser = { uid: 'c' }; jest.spyOn(Alert, 'alert').mockImplementation(() => {}); });

test('Journey shows the streak, road, goals, chests and medals, and links to check-in', async () => {
  mockJourney.get.mockResolvedValue(view());
  const navigation = { goBack: jest.fn(), navigate: jest.fn() }, screen = render(<Journey navigation={navigation} />); await flush();
  expect(screen.getByLabelText('You are here')).toBeTruthy();
  expect(screen.getByText('Today 0 / 5')).toBeTruthy();
  expect(screen.getByText('Visit 5 host profiles')).toBeTruthy();
  expect(screen.getByText('This week · goals finished')).toBeTruthy();
  expect(screen.queryByText('Your first week')).toBeNull();
  fireEvent.press(screen.getByText("Collect today's reward"));
  expect(navigation.navigate).toHaveBeenCalledWith('Rewards');
});

test('opening a chest claims it once, shows what was inside and removes it', async () => {
  mockJourney.get.mockResolvedValueOnce(view({ ...OLD, gifts: [CHEST] })).mockResolvedValue(view());
  let resolve; mockJourney.claimGift.mockReturnValue(new Promise((done) => { resolve = done; }));
  const screen = render(<Journey navigation={{}} />); await flush();
  expect(screen.getByText('🎁 1 gift to open')).toBeTruthy();
  act(() => { fireEvent.press(screen.getByLabelText('Open Daily chest')); fireEvent.press(screen.getByLabelText('Open Daily chest')); });
  expect(mockJourney.claimGift).toHaveBeenCalledTimes(1);
  await act(async () => resolve({ id: CHEST.id, reward: CHEST.reward })); await flush();
  expect(screen.getByText('DAILY CHEST')).toBeTruthy();
  expect(screen.queryByLabelText('Open Daily chest')).toBeNull();
});

test('a failed open keeps the gift and says so', async () => {
  mockJourney.get.mockResolvedValue(view({ ...OLD, gifts: [CHEST] }));
  mockJourney.claimGift.mockRejectedValue(new Error('offline'));
  const screen = render(<Journey navigation={{}} />); await flush();
  await act(async () => fireEvent.press(screen.getByLabelText('Open Daily chest')));
  expect(Alert.alert).toHaveBeenCalledWith('Could not open this gift', 'offline');
  expect(screen.getByLabelText('Open Daily chest')).toBeTruthy();
});

test('a level-up is acknowledged and its gift opens through the level milestone', async () => {
  mockJourney.get.mockResolvedValue(view({ ...OLD, levelSeen: 0 }, { activityPoints: 12000 }));
  mockLevels.claim.mockResolvedValue({ level: 1, reward: { freeMessages: 3 } });
  const screen = render(<Journey navigation={{}} />); await flush();
  expect(screen.getByText('LEVEL UP')).toBeTruthy();
  await act(async () => { fireEvent.press(screen.getByText('See my gifts')); });
  expect(mockJourney.acknowledgeLevelUp).toHaveBeenCalled();
  await act(async () => fireEvent.press(screen.getByLabelText('Open Level 1 gift')));
  expect(mockLevels.claim).toHaveBeenCalledWith(1);
});

test('new members see the first week; hosts see nothing; errors offer a retry', async () => {
  mockJourney.get.mockResolvedValueOnce(view({ startedAtMs: T0 - J.DAY_MS }));
  let screen = render(<Journey navigation={{}} />); await flush();
  expect(screen.getByText('Day 2 of 7')).toBeTruthy(); screen.unmount();
  mockJourney.get.mockRejectedValueOnce(new Error('offline'));
  screen = render(<Journey navigation={{}} />); await flush();
  expect(screen.getByText('Your Journey could not load.')).toBeTruthy(); screen.unmount();
  mockJourney.get.mockClear(); mockUser = { uid: 'h', hostStatus: { isApproved: true } };
  screen = render(<Journey navigation={{}} />); await flush();
  expect(screen.toJSON()).toBeNull(); expect(mockJourney.get).not.toHaveBeenCalled();
});

test('the road works from Level 0 to the top Level', () => {
  expect(memberRoad(view(), 340).stops.map((s) => s.level - 1)).toEqual([0, 1, 2]);
  expect(memberRoad(view(OLD, { activityPoints: 40000 }), 340).stops.map((s) => s.level - 1)).toEqual([1, 2, 3, 4]);
  expect(memberRoad(view(OLD, { activityPoints: 1e8 }), 340).pegs).toEqual([]);
  expect(levelPerk(view().road[1])).toMatch(/^3 Chat Passes/);
});

test('the card and the feed pill open Journey and flag waiting gifts', () => {
  const journey = view({ ...OLD, gifts: [CHEST] }), onPress = jest.fn();
  const card = render(<MemberGoalsCard journey={journey} onPress={onPress} />);
  fireEvent.press(card.getByLabelText('Open your Journey'));
  expect(card.getByText('🎁 1 to open')).toBeTruthy();
  const pill = render(<JourneyPill journey={journey} onPress={onPress} />);
  fireEvent.press(pill.getByLabelText('Journey, 0 days streak, 0 of 5 goals, 1 gift to open'));
  expect(onPress).toHaveBeenCalledTimes(2);
  expect(memberRings(journey).every((v) => v >= 0 && v <= 1)).toBe(true);
});

test('members can turn off their own reminders, and never see the host ones', async () => {
  mockJourney.get.mockResolvedValue(view());
  const screen = render(<Journey navigation={{ goBack: jest.fn(), navigate: jest.fn() }} />); await flush();
  expect(screen.queryByText('Host only')).toBeNull();
  fireEvent(screen.getByLabelText('Gifts waiting for you'), 'valueChange', false); await flush();
  expect(mockMute).toHaveBeenCalledWith('member_reward', true);
  screen.unmount();
});
