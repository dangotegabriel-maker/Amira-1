import { getFunctions, httpsCallable } from 'firebase/functions';
import { app } from './firebaseService';
import './callService';
const functions = getFunctions(app, 'us-central1');
const invoke = async (name, data = {}) => (await httpsCallable(functions, name)(data)).data;
// Member Journey: goals, chests, streak, weekly medals. The server owns every number.
export const memberJourneyService = {
  get: () => invoke('getMemberJourney'),
  claimGift: (id) => invoke('claimMemberJourneyGift', { id }),
  acknowledgeLevelUp: () => invoke('acknowledgeMemberLevelUp'),
};
