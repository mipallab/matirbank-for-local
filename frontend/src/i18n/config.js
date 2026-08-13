import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import bnTranslation from './locales/bn.json';
import enTranslation from './locales/en.json';

const savedLng = localStorage.getItem('i18nextLng') || 'bn';

i18n
  .use(initReactI18next)
  .init({
    resources: {
      bn: { translation: bnTranslation },
      en: { translation: enTranslation },
    },
    lng: savedLng,
    fallbackLng: 'bn',
    interpolation: {
      escapeValue: false, // React already escapes values
    },
  });

// Save language preference whenever it changes
i18n.on('languageChanged', (lng) => {
  localStorage.setItem('i18nextLng', lng);
});

export default i18n;
