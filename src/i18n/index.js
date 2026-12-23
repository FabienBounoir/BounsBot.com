import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from 'i18next-browser-languagedetector';

// une langue n'est téléchargée que si elle sert
const files = import.meta.glob('../locales/*/translation.json', { import: 'default' })
const loader = {
  type: 'backend',
  read: (language, _, done) => {
    const load = files[`../locales/${language}/translation.json`]
    load ? load().then(texts => done(null, texts), done) : done(null, {})
  }
}

/** Terminé quand les textes sont chargés : à attendre avant le premier affichage */
export const ready = i18n
  .use(LanguageDetector)
  .use(loader)
  .use(initReactI18next) // passes i18n down to react-i18next
  .init({
    load: 'languageOnly', // fr-FR -> fr
    lng: navigator.language, // It acts as default language. When the site loads, content is shown in this language.  
    debug: import.meta.env.DEV,
    fallbackLng: "en", // use de if selected language is not available
    interpolation: {
      escapeValue: false
    },
    ns: "translation", // namespaces help to divide huge translations into multiple small files.
    defaultNS: "translation"
  });

export default i18n;
