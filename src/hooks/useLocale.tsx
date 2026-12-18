import React, { createContext, useContext, useState } from 'react';
import { t, type Locale, type TranslationKey } from '../lib/i18n.ts';

interface LocaleContextValue {
  locale: Locale;
  setLocale: (loc: Locale) => void;
  toggleLocale: () => void;
  tr: (key: TranslationKey) => string;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocale] = useState<Locale>('en');

  const toggleLocale = () => setLocale((prev) => (prev === 'en' ? 'bn' : 'en'));
  const tr = (key: TranslationKey) => t(locale, key);

  return (
    <LocaleContext.Provider value={{ locale, setLocale, toggleLocale, tr }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error('useLocale must be used inside LocaleProvider');
  return ctx;
}
