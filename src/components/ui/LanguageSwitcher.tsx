'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Globe } from 'lucide-react';
import { LOCALE_COOKIE, locales } from '@/i18n/config';
import type { Locale } from '@/i18n/config';
import { useI18n } from '@/i18n/provider';
import { cn } from '@/lib/cn';

/**
 * Selector de idioma ES / EN. Guarda la preferencia en una cookie y refresca
 * los componentes de servidor sin perder el estado de la aplicación.
 */
export function LanguageSwitcher({ invert = false, className }: { invert?: boolean; className?: string }) {
  const { locale, t } = useI18n();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const change = (next: Locale) => {
    if (next === locale) return;
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = next;
    startTransition(() => router.refresh());
  };

  return (
    <div
      className={cn(
        'inline-flex items-center gap-1 rounded-full border p-1 text-xs font-semibold',
        invert ? 'border-white/15 bg-white/5 text-white/70' : 'border-ink-200 bg-white/80 text-ink-500',
        isPending && 'opacity-70',
        className,
      )}
      role="group"
      aria-label={t.nav.language}
    >
      <Globe className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
      {locales.map((code) => {
        const active = code === locale;
        return (
          <button
            key={code}
            type="button"
            onClick={() => change(code)}
            aria-pressed={active}
            title={t.languages[code]}
            className={cn(
              'rounded-full px-2 py-0.5 uppercase tracking-wide transition-colors',
              active
                ? invert
                  ? 'bg-white text-ink-900'
                  : 'bg-ink-900 text-white'
                : invert
                  ? 'hover:text-white'
                  : 'hover:text-ink-900',
            )}
          >
            {code}
          </button>
        );
      })}
    </div>
  );
}
