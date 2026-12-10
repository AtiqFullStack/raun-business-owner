import { useCallback } from 'react';
import { useLanguage, type AppLanguage } from '../store/useLanguage';
import { TRANSLATIONS, en, type TranslationKey } from './translations';

export type { TranslationKey, AppLanguage };

export function translateWithLanguage(
  language: AppLanguage,
  key: TranslationKey,
  vars?: Record<string, string | number>,
): string {
  const dict = TRANSLATIONS[language] ?? en;
  const raw = dict[key] ?? en[key] ?? key;
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (_, k: string) =>
    vars[k] !== undefined ? String(vars[k]) : `{${k}}`,
  );
}

export function translate(
  key: TranslationKey,
  vars?: Record<string, string | number>,
): string {
  return translateWithLanguage(useLanguage.getState().language, key, vars);
}

export function useT() {
  const language = useLanguage(state => state.language);
  const setLanguage = useLanguage(state => state.setLanguage);
  const toggleLanguage = useLanguage(state => state.toggleLanguage);

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) =>
      translateWithLanguage(language, key, vars),
    [language],
  );

  return {
    t,
    language,
    setLanguage,
    toggleLanguage,
  };
}
