import React, { createContext, useContext, useEffect, useMemo } from 'react';
import { AppLanguage } from '../types/media';
import {
  formatLocalizedWatchTime,
  getDirectionForLanguage,
  translate,
  TranslationKey,
} from './translations';

interface I18nContextValue {
  lang: AppLanguage;
  dir: 'ltr' | 'rtl';
  isRtl: boolean;
  t: (key: TranslationKey) => string;
  formatWatchTime: (totalSeconds: number) => string;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'en',
  dir: 'ltr',
  isRtl: false,
  t: (key) => translate('en', key),
  formatWatchTime: (sec) => formatLocalizedWatchTime(sec, 'en'),
});

export const I18nProvider: React.FC<{
  language: AppLanguage;
  children: React.ReactNode;
}> = ({ language, children }) => {
  const dir = getDirectionForLanguage(language);
  const isRtl = dir === 'rtl';

  // Synchronize <html dir="..." lang="..."> for automatic RTL layout and Persian font stack
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('dir', dir);
    root.setAttribute('lang', language);
    if (isRtl) {
      root.classList.add('nova-rtl');
    } else {
      root.classList.remove('nova-rtl');
    }
  }, [dir, isRtl, language]);

  const value = useMemo<I18nContextValue>(
    () => ({
      lang: language,
      dir,
      isRtl,
      t: (key) => translate(language, key),
      formatWatchTime: (sec) => formatLocalizedWatchTime(sec, language),
    }),
    [language, dir, isRtl]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
