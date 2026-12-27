'use client';

import { ChevronDown } from 'lucide-react';
import { useI18n } from '@/i18n/provider';

export function Faq() {
  const { t } = useI18n();

  return (
    <section id="faq" className="scroll-mt-20 py-20 sm:py-28">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-600">{t.faq.eyebrow}</p>
          <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-ink-950 sm:text-4xl">
            {t.faq.title}
          </h2>
        </div>

        <div className="mt-12 space-y-3">
          {t.faq.items.map((item, index) => (
            <details
              key={item.q}
              open={index === 0}
              className="group rounded-2xl border border-ink-200/90 bg-white px-5 py-1 transition-shadow open:shadow-soft sm:px-6"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-display text-base font-bold tracking-tight text-ink-950 [&::-webkit-details-marker]:hidden">
                <span>{item.q}</span>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink-50 text-ink-500 transition-all duration-200 group-open:rotate-180 group-open:bg-brand-50 group-open:text-brand-600">
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                </span>
              </summary>
              <p className="pb-5 pr-8 text-sm leading-relaxed text-ink-600">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
