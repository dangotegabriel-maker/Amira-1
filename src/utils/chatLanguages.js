// Same language list the server translates into.
const { LANGUAGES, COUNTRY_LANGUAGE } = require('../../functions/src/translationDomain');

export const CHAT_LANGUAGES = LANGUAGES;
export const LANGUAGE_NAMES = Object.freeze(Object.fromEntries(LANGUAGES.map((item) => [item.code, item.name])));
export const chatLanguageFor = (user) => {
  if (LANGUAGE_NAMES[user?.chatLanguage]) return user.chatLanguage;
  return COUNTRY_LANGUAGE[String(user?.countryCode || '').toUpperCase()] || 'en';
};
