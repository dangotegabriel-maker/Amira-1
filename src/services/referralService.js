import { invokeSocial } from './socialBackend';
export const referralService = Object.freeze({
  summary: () => invokeSocial('getReferralSummary', {}),
  apply: (code) => invokeSocial('applyReferralCode', { code }),
});
