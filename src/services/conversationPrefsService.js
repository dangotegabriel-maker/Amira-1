import { collection, doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from './firebaseService';
import { normalizePrefs } from '../utils/conversationPrefs';

export { DEFAULT_PREFS, normalizePrefs, messageTimeMs, visibleAfterClear, sortInbox } from '../utils/conversationPrefs';

// Per-user pin / mute / clear-history. Stored under the user's own profile so the
// shared conversation (written by trusted server transactions) is never touched.
export const conversationPrefsService = {
  subscribeAll: (onValue, onError) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return () => {};
    return onSnapshot(collection(db, 'users', uid, 'conversationPrefs'), (snapshot) =>
      onValue(Object.fromEntries(snapshot.docs.map((entry) => [entry.id, normalizePrefs(entry.data())]))), onError);
  },
  subscribe: (conversationId, onValue, onError) => {
    const uid = auth.currentUser?.uid;
    if (!uid || !conversationId) return () => {};
    return onSnapshot(doc(db, 'users', uid, 'conversationPrefs', conversationId), (snapshot) =>
      onValue(normalizePrefs(snapshot.exists() ? snapshot.data() : null)), onError);
  },
  update: async (conversationId, current, patch) => {
    const uid = auth.currentUser?.uid;
    if (!uid || !conversationId) throw new Error('Sign in required.');
    const next = { ...normalizePrefs(current), ...patch };
    await setDoc(doc(db, 'users', uid, 'conversationPrefs', conversationId), { ...normalizePrefs(next), updatedAt: serverTimestamp() });
    return normalizePrefs(next);
  },
};
