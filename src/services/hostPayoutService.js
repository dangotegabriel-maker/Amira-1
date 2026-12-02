import { invokeSocial } from './socialBackend';
export const hostPayoutService = Object.freeze({
  terms: () => invokeSocial('getHostPayoutTerms', {}),
  list: () => invokeSocial('listHostWithdrawals', {}),
  request: (credits, method) => invokeSocial('requestHostWithdrawal', { credits, method }),
  cancel: (payoutId) => invokeSocial('cancelHostWithdrawal', { payoutId }),
});
