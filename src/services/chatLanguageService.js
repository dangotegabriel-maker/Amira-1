import { invokeSocial } from './socialBackend';

export const chatLanguageService = Object.freeze({
  set: ({ language, autoTranslate }) => invokeSocial('setChatLanguage', {
    ...(language !== undefined ? { language } : {}),
    ...(autoTranslate !== undefined ? { autoTranslate } : {}),
  }),
  // Server fills in translations for recent messages that arrived while off.
  catchUp: (conversationId, messageIds) => invokeSocial('translateChatMessages', { conversationId, messageIds }),
});
