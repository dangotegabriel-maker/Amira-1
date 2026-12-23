import { getFunctions, httpsCallable } from 'firebase/functions';
import { app } from './firebaseService';
import './callService';
const functions = getFunctions(app, 'us-central1');
const invoke = async (name, data = {}) => (await httpsCallable(functions, name)(data)).data;
// Host Journey: levels, daily tasks, streak, weekly medals. The server owns every number.
export const hostJourneyService = {
  get: () => invoke('getHostJourney'),
  acknowledgeLevelUp: () => invoke('acknowledgeHostLevelUp'),
  openChest: (kind) => invoke('openHostChest', { kind }),
  league: () => invoke('getHostLeague'),
};
