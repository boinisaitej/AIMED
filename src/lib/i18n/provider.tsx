"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { defaultLocale, isLocale, type Locale } from "./config";
import { getDictionary, type Dict } from "./dictionaries";

type I18nValue = {
  locale: Locale;
  t: Dict;
  setLocale: (l: Locale) => void;
};

const I18nContext = createContext<I18nValue | null>(null);

const STORAGE_KEY = "medflow.locale";

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(defaultLocale);

  // Restore saved language on mount.
  useEffect(() => {
    const saved = typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
    if (saved && isLocale(saved)) setLocaleState(saved);
  }, []);

  const setLocale = (l: Locale) => {
    setLocaleState(l);
    if (typeof window !== "undefined") {
      localStorage.setItem(STORAGE_KEY, l);
      document.documentElement.lang = l;
    }
  };

  return (
    <I18nContext.Provider value={{ locale, t: getDictionary(locale), setLocale }}>
      {children}
    </I18nContext.Provider>
  );
}

// Hook giving the active locale, its dictionary (`t`), and a setter.
export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within <I18nProvider>");
  return ctx;
}
