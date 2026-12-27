'use client';

import { BadgeDollarSign, Download, Fingerprint, ScanSearch, SlidersHorizontal, TrendingDown } from 'lucide-react';
import { useI18n } from '@/i18n/provider';

const ICONS = [ScanSearch, Fingerprint, BadgeDollarSign, TrendingDown, SlidersHorizontal, Download];

export function Features() {
  const { t } = useI18n();

  return (
    <section id="features" className="relative scroll-mt-20 py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-600">{t.features.eyebrow}</p>
          <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-ink-950 sm:text-4xl">
            {t.features.title}
          </h2>
          <p className="mt-4 text-base leading-relaxed text-ink-600 sm:text-lg">{t.features.subtitle}</p>
        </div>

        <ul className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {t.features.items.map((item, index) => {
            const Icon = ICONS[index] ?? ScanSearch;
            return (
              <li
                key={item.title}
                className="group relative flex flex-col rounded-2xl border border-ink-200/80 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-200 hover:-translate-y-1 hover:border-brand-200 hover:shadow-lift"
              >
                <span className="mb-5 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-inset ring-brand-100 transition-colors duration-200 group-hover:bg-brand-600 group-hover:text-white group-hover:ring-brand-600">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="font-display text-lg font-bold tracking-tight text-ink-950">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-600">{item.description}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
