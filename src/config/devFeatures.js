const isDevelopmentBuild = typeof __DEV__ !== 'undefined' && __DEV__ === true;

export const canUseDemoHosts = ({ isDev = false, explicitlyDisabled = false } = {}) => (
  isDev === true && explicitlyDisabled !== true
);
export const canUseCallSimulator = ({ isDev = false, enabled = false } = {}) => isDev === true && enabled === true;

// Installed test builds (EAS "preview" or "development" channel) may use quick
// test accounts too; store/production builds never do.
const readUpdatesChannel = () => {
  try { return require('expo-updates')?.channel || ''; } catch { return ''; }
};
export const canUseQuickLogin = ({ isDev = false, channel = '', explicitlyEnabled = false } = {}) => (
  isDev === true || explicitlyEnabled === true || channel === 'preview' || channel === 'development'
);

export const DEV_FEATURES = Object.freeze({
  enableDemoHosts: canUseDemoHosts({
    isDev: isDevelopmentBuild,
    explicitlyDisabled: process.env.EXPO_PUBLIC_ENABLE_DEMO_HOSTS === 'false',
  }),
  enableQuickLogin: canUseQuickLogin({
    isDev: isDevelopmentBuild,
    channel: readUpdatesChannel(),
    explicitlyEnabled: process.env.EXPO_PUBLIC_ENABLE_QUICK_LOGIN === 'true',
  }),
  enableCallSimulator: canUseCallSimulator({ isDev: isDevelopmentBuild, enabled: process.env.EXPO_PUBLIC_ENABLE_CALL_SIMULATOR === 'true' }),
});
