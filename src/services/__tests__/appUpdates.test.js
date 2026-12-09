import { applyUpdateOnLaunch } from '../appUpdates';

jest.mock('expo-updates', () => ({ isEnabled: false }));

const fakeUpdates = (overrides = {}) => ({
  isEnabled: true,
  checkForUpdateAsync: jest.fn(async () => ({ isAvailable: true })),
  fetchUpdateAsync: jest.fn(async () => ({})),
  reloadAsync: jest.fn(async () => {}),
  ...overrides,
});

describe('applyUpdateOnLaunch', () => {
  it('does nothing in development', async () => {
    const updates = fakeUpdates();
    await expect(applyUpdateOnLaunch({ updates, isDev: true })).resolves.toBe('skipped');
    expect(updates.checkForUpdateAsync).not.toHaveBeenCalled();
  });

  it('does nothing when updates are disabled', async () => {
    const updates = fakeUpdates({ isEnabled: false });
    await expect(applyUpdateOnLaunch({ updates, isDev: false })).resolves.toBe('skipped');
  });

  it('stays on the current version when nothing new is published', async () => {
    const updates = fakeUpdates({ checkForUpdateAsync: jest.fn(async () => ({ isAvailable: false })) });
    await expect(applyUpdateOnLaunch({ updates, isDev: false })).resolves.toBe('current');
    expect(updates.fetchUpdateAsync).not.toHaveBeenCalled();
  });

  it('downloads and restarts into a new update found right after launch', async () => {
    const updates = fakeUpdates();
    await expect(applyUpdateOnLaunch({ updates, isDev: false })).resolves.toBe('reloaded');
    expect(updates.reloadAsync).toHaveBeenCalled();
  });

  it('keeps a slow download for the next launch instead of interrupting', async () => {
    const times = [0, 10000];
    const updates = fakeUpdates();
    await expect(applyUpdateOnLaunch({ updates, isDev: false, now: () => times.shift() })).resolves.toBe('next-launch');
    expect(updates.reloadAsync).not.toHaveBeenCalled();
  });

  it('never throws when the check fails', async () => {
    const updates = fakeUpdates({ checkForUpdateAsync: jest.fn(async () => { throw new Error('offline'); }) });
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    await expect(applyUpdateOnLaunch({ updates, isDev: false })).resolves.toBe('failed');
  });
});
