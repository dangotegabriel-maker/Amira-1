import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { auth, db } from './firebaseService';

export const SUPPORT_CATEGORIES = [
  { key: 'account', label: 'Account or login' },
  { key: 'payment', label: 'Credits or payment' },
  { key: 'call', label: 'Video call problem' },
  { key: 'safety', label: 'Safety concern' },
  { key: 'host', label: 'Becoming a Host' },
  { key: 'feedback', label: 'Feedback or idea' },
  { key: 'other', label: 'Something else' },
];

export const validateTicket = ({ category, message }) => {
  if (!SUPPORT_CATEGORIES.some((entry) => entry.key === category)) return 'Choose what your message is about.';
  const length = typeof message === 'string' ? message.trim().length : 0;
  if (length < 10) return 'Tell us a bit more (at least 10 characters).';
  if (length > 2000) return 'Keep your message under 2,000 characters.';
  return '';
};

export const supportService = {
  submit: async ({ category, message, contactConsent = true }) => {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Sign in required.');
    const problem = validateTicket({ category, message });
    if (problem) throw new Error(problem);
    const ref = await addDoc(collection(db, 'supportTickets'), { uid, category, message: message.trim(), contactConsent: contactConsent === true, status: 'open', createdAt: serverTimestamp() });
    return ref.id;
  },
};
