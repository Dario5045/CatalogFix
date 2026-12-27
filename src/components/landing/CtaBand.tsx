'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useI18n } from '@/i18n/provider';

export function CtaBand() {
  const { t } = useI18n();

  return (
    <section className="pb-20 pt-4 sm:pb-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 via-brand-700 to-violet-700 px-6 py-14 text-center shadow-lift sm:px-12 sm:py-16">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div className="absolute inset-0 bg-grid-dark opacity-40 [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
            <div className="absolute -left-20 -top-24 h-72 w-72 rounded-full bg-white/15 blur-3xl" />
            <div className="absolute -bottom-28 -right-16 h-80 w-80 rounded-full bg-sky-400/25 blur-3xl" />
          </div>

          <div className="relative mx-auto max-w-2xl">
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">{t.cta.title}</h2>
            <p className="mt-4 text-base leading-relaxed text-brand-100 sm:text-lg">{t.cta.subtitle}</p>
            <div className="mt-8 flex justify-center">
              <Link
                href="/app"
                className="group inline-flex items-center gap-2 rounded-xl bg-white px-7 py-3.5 text-base font-semibold text-brand-700 shadow-xl transition-all hover:-translate-y-0.5 hover:bg-brand-50"
              >
                {t.cta.button}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            </div>
            <p className="mt-5 text-xs font-medium text-brand-200 sm:text-sm">{t.cta.note}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
