'use client';

import { createContext, useContext, useMemo } from 'react';
import type { ReactNode } from 'react';
import { formatMessage, getDictionary } from './config';
import type { Dictionary, Locale } from './config';

interface I18nContextValue {
  locale: Locale;
  /** Diccionario del idioma activo. */
  t: Dictionary;
  /** Interpola parámetros en una plantilla. */
  fmt: (template: string, params?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({
  locale,
  dictionary,
  children,
}: {
  locale: Locale;
  dictionary?: Dictionary;
  children: ReactNode;
}) {
  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      t: dictionary ?? getDictionary(locale),
      fmt: formatMessage,
    }),
    [locale, dictionary],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) throw new Error('useI18n debe usarse dentro de <I18nProvider>.');
  return context;
}
