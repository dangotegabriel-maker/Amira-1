import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from 'firebase/firestore';

import { auth, db } from './firebaseService';
import { publicIdentityService } from './publicIdentityService';
import { blockService } from './blockService';
import { getDirectConversationId } from '../utils/socialDomain';

export const messagingService = {
  getConversationId: getDirectConversationId,

  prepareConversation: async (receiverId, isCurrent = () => true) => {
    const sender = auth.currentUser;

    if (!sender?.uid || !receiverId || receiverId === sender.uid) {
      throw new Error('Choose a valid recipient.');
    }

    if ((await blockService.getRelationship(receiverId)).blocked) {
      throw new Error(
        'Messaging is unavailable because one of you has blocked the other.'
      );
    }

    if (auth.currentUser !== sender || !isCurrent()) throw new Error('Session changed.');
    const receiverProfile = await publicIdentityService.message(receiverId);
    if (auth.currentUser !== sender || !isCurrent()) throw new Error('Session changed.');

    if (!receiverProfile) {
      throw new Error('Recipient profile is unavailable.');
    }

    const conversationId = getDirectConversationId(
      sender.uid,
      receiverId
    );

    const conversationRef = doc(
      db,
      'conversations',
      conversationId
    );

    try {
      return {
        conversationId,
        exists: (await getDoc(conversationRef)).exists(),
      };
    } catch (error) {
      // A participant-only read cannot authorize a document
      // that does not exist yet. Treat that specific result
      // as a new conversation.
      if (
        error?.code === 'permission-denied' ||
        error?.code === 'firestore/permission-denied'
      ) {
        return {
          conversationId,
          exists: false,
        };
      }

      throw error;
    }
  },

  subscribeInbox: (onValue, onError, { all = false } = {}) => {
    const uid = auth.currentUser?.uid;

    if (!uid) return () => {};

    return onSnapshot(
      query(
        collection(db, 'conversations'),
        where('participantIds', 'array-contains', uid),
        orderBy('lastMessageAt', 'desc'),
        ...(all ? [] : [limit(100)])
      ),
      { includeMetadataChanges: true },
      (snapshot) =>
        onValue(
          snapshot.docs.map((entry) => ({
            id: entry.id,
            ...entry.data(),
          })),
          { fromCache: snapshot.metadata.fromCache }
        ),
      onError
    );
  },

  subscribeMessages: (conversationId, onValue, onError) => {
    const session = auth.currentUser;
    if (!session) return () => {};
    let active = true;
    const current = () => active && auth.currentUser === session;
    const stop = onSnapshot(
      query(
        collection(
          db,
          'conversations',
          conversationId,
          'messages'
        ),
        orderBy('createdAt', 'desc'),
        limit(250)
      ),
      (snapshot) => {
        if (!current()) return;
        // Select the newest bounded window, then render oldest to newest.
        // Reverse the full query order, including Firestore's document-ID tie break.
        onValue(
          snapshot.docs.map((entry) => ({
            id: entry.id,
            ...entry.data(),
          })).reverse()
        );
      },
      (error) => { if (current()) onError?.(error); }
    );
    return () => { active = false; stop(); };
  },

  subscribeConversation: (conversationId, onValue, onError) => {
    let active = true;
    const authUser = auth.currentUser;
    const current = () => active && auth.currentUser === authUser;
    const stop = onSnapshot(doc(db, 'conversations', conversationId), snapshot => {
      if (current()) onValue(snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null);
    }, error => { if (current()) onError?.(error); });
    return () => { active = false; stop(); };
  },

  createMessageId: () => doc(collection(db, 'messageRequests')).id,

  sendText: async (receiverId, text, conversationAlreadyExists = false, messageId, replyToId) => {
    if (!auth.currentUser?.uid) throw new Error('Sign in required.');
    const { invokeSocial } = require('./socialBackend');
    const result = await invokeSocial('sendTextMessage', {
      receiverId, text, type: 'text',
      messageId: messageId || messagingService.createMessageId(),
      ...(replyToId ? { replyToId } : {}),
    });
    return result.conversationId;
  },

  markRead: async (conversationId) => {
    const uid = auth.currentUser?.uid;

    if (!uid || !conversationId) return;

    const conversationRef = doc(
      db,
      'conversations',
      conversationId
    );

    await runTransaction(db, async (transaction) => {
      const snapshot =
        await transaction.get(conversationRef);

      if (
        !snapshot.exists() ||
        !snapshot.data().participantIds?.includes(uid)
      ) {
        return;
      }

      transaction.update(conversationRef, {
        [`unreadCounts.${uid}`]: 0,
        [`lastReadAt.${uid}`]: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
  },
};
