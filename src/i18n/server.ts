import { cookies } from 'next/headers';
import { LOCALE_COOKIE, defaultLocale, getDictionary, isLocale } from './config';
import type { Dictionary, Locale } from './config';

/** Lee el idioma activo de la cookie (solo componentes de servidor). */
export function getLocale(): Locale {
  const value = cookies().get(LOCALE_COOKIE)?.value;
  return isLocale(value) ? value : defaultLocale;
}

export function getServerDictionary(): { locale: Locale; dictionary: Dictionary } {
  const locale = getLocale();
  return { locale, dictionary: getDictionary(locale) };
}
