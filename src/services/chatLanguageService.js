import { invokeSocial } from './socialBackend';

export const chatLanguageService = Object.freeze({
  set: ({ language, autoTranslate }) => invokeSocial('setChatLanguage', {
    ...(language !== undefined ? { language } : {}),
    ...(autoTranslate !== undefined ? { autoTranslate } : {}),
  }),
});
