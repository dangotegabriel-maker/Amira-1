import { canUseDemoHosts, canUseQuickLogin } from '../devFeatures';

describe('development discovery fixtures', () => {
  it('is impossible to enable fixtures in a non-development build', () => {
    expect(canUseDemoHosts({ isDev: false, explicitlyDisabled: false })).toBe(false);
  });

  it('supports an explicit development opt-out', () => {
    expect(canUseDemoHosts({ isDev: true, explicitlyDisabled: true })).toBe(false);
    expect(canUseDemoHosts({ isDev: true, explicitlyDisabled: false })).toBe(true);
  });
});

describe('quick test accounts', () => {
  it('are available in development and installed test builds only', () => {
    expect(canUseQuickLogin({ isDev: true })).toBe(true);
    expect(canUseQuickLogin({ channel: 'preview' })).toBe(true);
    expect(canUseQuickLogin({ channel: 'development' })).toBe(true);
    expect(canUseQuickLogin({ channel: 'production' })).toBe(false);
    expect(canUseQuickLogin({})).toBe(false);
  });
});
