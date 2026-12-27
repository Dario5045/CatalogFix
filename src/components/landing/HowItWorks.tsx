'use client';

import Link from 'next/link';
import { ArrowRight, Download, ListChecks, Sparkles, Upload, Wrench } from 'lucide-react';
import { useI18n } from '@/i18n/provider';

const ICONS = [Upload, ListChecks, Wrench, Download];

export function HowItWorks() {
  const { t } = useI18n();

  return (
    <section id="how-it-works" className="relative scroll-mt-20 overflow-hidden bg-ink-950 py-20 text-white sm:py-28">
      {/* Fondo de la sección oscura */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-grid-dark opacity-60 [mask-image:radial-gradient(ellipse_70%_70%_at_50%_30%,black,transparent)]" />
        <div className="absolute -left-32 top-0 h-96 w-96 rounded-full bg-brand-600/25 blur-3xl" />
        <div className="absolute -right-24 bottom-0 h-96 w-96 rounded-full bg-violet-600/20 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-300">{t.steps.eyebrow}</p>
          <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            {t.steps.title}
          </h2>
          <p className="mt-4 text-base leading-relaxed text-ink-300 sm:text-lg">{t.steps.subtitle}</p>
        </div>

        <ol className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {t.steps.items.map((item, index) => {
            const Icon = ICONS[index] ?? Upload;
            return (
              <li
                key={item.title}
                className="relative flex flex-col rounded-2xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur transition-colors duration-200 hover:border-brand-400/40 hover:bg-white/[0.07]"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-violet-500 text-white shadow-[0_10px_24px_-10px_rgba(129,140,248,0.9)]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="font-display text-3xl font-extrabold tracking-tight text-white/15" aria-hidden="true">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                </div>
                <h3 className="mt-5 font-display text-lg font-bold tracking-tight text-white">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-300">{item.description}</p>
              </li>
            );
          })}
        </ol>

        <div className="mt-12 flex justify-center">
          <Link
            href="/app?demo=1"
            className="group inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3.5 text-base font-semibold text-ink-950 shadow-lg transition-all hover:-translate-y-0.5 hover:bg-brand-50"
          >
            <Sparkles className="h-4 w-4 text-brand-600" aria-hidden="true" />
            {t.hero.ctaSecondary}
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
