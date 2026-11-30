import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { translations } from "../i18n/translations";

export const LANGUAGE_STORAGE_KEY = "jansync_language";

export const SUPPORTED_LANGUAGES = ["English", "हिन्दी", "ಕನ್ನಡ", "తెలుగు"];

const HTML_LANG_MAP = {
  English: "en",
  "हिन्दी": "hi",
  "ಕನ್ನಡ": "kn",
  "తెలుగు": "te"
};

function getInitialLanguage() {
  if (typeof window === "undefined") return "English";
  try {
    const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (saved && SUPPORTED_LANGUAGES.includes(saved)) {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return "English";
}

export function formatTranslation(template, vars = {}) {
  if (typeof template !== "string") return "";
  return template.replace(/\{(\w+)\}/g, (_, key) =>
    vars[key] !== undefined && vars[key] !== null ? String(vars[key]) : ""
  );
}

const LanguageContext = createContext({
  language: "English",
  setLanguage: () => {},
  t: translations.English,
  supportedLanguages: SUPPORTED_LANGUAGES,
  format: formatTranslation
});

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(getInitialLanguage);

  useEffect(() => {
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      // Ignore storage access errors
    }
    if (typeof document !== "undefined") {
      document.documentElement.lang = HTML_LANG_MAP[language] || "en";
    }
  }, [language]);

  const setLanguage = (nextLanguage) => {
    if (SUPPORTED_LANGUAGES.includes(nextLanguage)) {
      setLanguageState(nextLanguage);
    }
  };

  const t = useMemo(() => {
    const active = translations[language] || translations.English;
    return {
      ...translations.English,
      ...active
    };
  }, [language]);

  const value = useMemo(
    () => ({
      language,
      setLanguage,
      t,
      supportedLanguages: SUPPORTED_LANGUAGES,
      format: formatTranslation
    }),
    [language, t]
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
