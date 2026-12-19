import AsyncStorage from '@react-native-async-storage/async-storage';

// Which story ids this phone has already watched, so watched stories turn
// grey and move to the end of the strip. Kept small: stories last 24 hours.
const KEY = 'amira.storiesSeen.v1';
const LIMIT = 400;
let seen = new Set();
let loaded = false;
let version = 0;
const listeners = new Set();
const emit = () => { version += 1; listeners.forEach((listener) => listener()); };

export const loadSeenStories = async () => {
  if (loaded) return;
  loaded = true;
  try { const raw = await AsyncStorage.getItem(KEY); const list = JSON.parse(raw || '[]'); if (Array.isArray(list)) { seen = new Set([...list.filter((id) => typeof id === 'string'), ...seen]); emit(); } } catch (e) { /* start fresh */ }
};

export const markStorySeen = (id) => {
  if (!id || seen.has(id)) return;
  seen.add(id);
  if (seen.size > LIMIT) seen = new Set([...seen].slice(-LIMIT));
  emit();
  AsyncStorage.setItem(KEY, JSON.stringify([...seen])).catch(() => {});
};

export const isStorySeen = (id) => seen.has(id);
export const allStoriesSeen = (stories = []) => stories.length > 0 && stories.every((story) => seen.has(story?.id || story?.uri));
export const subscribeSeenStories = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };
export const seenStoriesVersion = () => version;
