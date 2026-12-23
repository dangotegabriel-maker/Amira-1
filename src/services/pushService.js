import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { app } from './firebaseService';
import './callService';

const functions = getFunctions(app, 'us-central1');
const invoke = async (name, data = {}) => (await httpsCallable(functions, name)(data)).data;
// Loaded lazily so a build without the native module (or a test) keeps working.
const loadNotifications = () => { try { return require('expo-notifications'); } catch (_) { return null; } };

export const HOST_REMINDER_TYPES = Object.freeze([
  { type: 'host_streak', label: 'Streak about to end' },
  { type: 'host_level', label: 'Close to the next level' },
  { type: 'host_medal', label: 'Weekly medals' },
  { type: 'host_league', label: 'League place' },
]);

export const MEMBER_REMINDER_TYPES = Object.freeze([
  { type: 'member_streak', label: 'Streak about to end' },
  { type: 'member_reward', label: 'Gifts waiting for you' },
]);

export const pushService = {
  // Asks once for permission and sends this phone's Expo push token to the server.
  register: async () => {
    const Notifications = loadNotifications();
    if (!Notifications || Platform.OS === 'web') return { registered: false, reason: 'unavailable' };
    if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('default', { name: 'Amira', importance: Notifications.AndroidImportance?.HIGH ?? 4 });
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
    if (status !== 'granted') return { registered: false, reason: 'denied' };
    const projectId = Constants?.expoConfig?.extra?.eas?.projectId || Constants?.easConfig?.projectId;
    const { data: token } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    await invoke('registerPushToken', { token, platform: Platform.OS });
    return { registered: true, token };
  },
  preferences: () => invoke('getPushPreferences'),
  setMuted: (type, muted) => invoke('setPushMuted', { type, muted }),
  // Calls back with the notice data when the person taps a push.
  onOpen: (callback) => {
    const Notifications = loadNotifications();
    if (!Notifications) return () => {};
    Notifications.setNotificationHandler?.({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });
    const sub = Notifications.addNotificationResponseReceivedListener((response) => callback(response?.notification?.request?.content?.data || {}));
    return () => sub?.remove?.();
  },
};
