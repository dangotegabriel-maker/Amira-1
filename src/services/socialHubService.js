import { invokeSocial } from './socialBackend';

// Thin client for the server-side contacts, gift-history and account callables.
export const socialHubService = Object.freeze({
  contacts: (tab) => invokeSocial('listContacts', { tab }),
  giftHistory: (direction) => invokeSocial('listGiftHistory', { direction }),
  topGifters: () => invokeSocial('getTopGifters', {}),
  deletionStatus: () => invokeSocial('getAccountDeletionStatus', {}),
  requestDeletion: (reason = '') => invokeSocial('requestAccountDeletion', { reason }),
  cancelDeletion: () => invokeSocial('cancelAccountDeletion', {}),
});
