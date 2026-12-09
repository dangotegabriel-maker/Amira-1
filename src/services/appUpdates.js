import * as Updates from 'expo-updates';

// How long after launch a freshly downloaded update may still restart the app.
// Past this window the person may be using the app, so the update waits for
// the next time Amira is opened instead (expo-updates applies it then).
const RELOAD_WINDOW_MS = 6000;

// Checks for a newer published update when the installed app starts.
// Does nothing in development (Metro / QR code) or when updates are off.
export async function applyUpdateOnLaunch({ updates = Updates, now = Date.now, isDev = __DEV__ } = {}) {
  if (isDev || !updates.isEnabled) return 'skipped';
  const startedAt = now();
  try {
    const check = await updates.checkForUpdateAsync();
    if (!check.isAvailable) return 'current';
    await updates.fetchUpdateAsync();
    if (now() - startedAt > RELOAD_WINDOW_MS) return 'next-launch';
    await updates.reloadAsync();
    return 'reloaded';
  } catch (error) {
    console.warn('Update check failed', error?.message);
    return 'failed';
  }
}
