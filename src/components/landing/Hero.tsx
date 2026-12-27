'use client';

import Link from 'next/link';
import {
  ArrowRight,
  FileSpreadsheet,
  FileText,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
} from 'lucide-react';
import { useI18n } from '@/i18n/provider';
import { HeroMock } from './HeroMock';

const TRUST_ICONS = [ShoppingBag, Store, FileText, FileSpreadsheet];

export function Hero() {
  const { t } = useI18n();

  return (
    <section className="relative overflow-hidden">
      {/* Fondo decorativo */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-grid mask-fade-edges opacity-80" />
        <div className="absolute -top-48 right-[-12%] h-[560px] w-[560px] rounded-full bg-brand-200/55 blur-3xl" />
        <div className="absolute -left-48 top-16 h-[460px] w-[460px] rounded-full bg-violet-200/45 blur-3xl" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-white" />
      </div>

      <div className="mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 sm:pt-16 lg:px-8 lg:pb-24 lg:pt-20">
        <div className="grid items-center gap-14 lg:grid-cols-[1.03fr_1fr] lg:gap-12">
          {/* Texto principal */}
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-brand-200/80 bg-white/80 py-1.5 pl-2 pr-3.5 text-xs font-semibold text-brand-700 shadow-sm backdrop-blur">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              {t.hero.badge}
            </span>

            <h1 className="mt-6 font-display text-4xl font-extrabold leading-[1.06] tracking-tight text-ink-950 sm:text-5xl lg:text-[3.6rem]">
              {t.hero.titleA} <span className="text-gradient">{t.hero.titleB}</span> {t.hero.titleC}
            </h1>

            <p className="mt-6 max-w-xl text-base leading-relaxed text-ink-600 sm:text-lg">{t.hero.subtitle}</p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href="/app"
                className="group inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 py-3.5 text-base font-semibold text-white shadow-glow transition-all hover:-translate-y-0.5 hover:bg-brand-700"
              >
                {t.hero.ctaPrimary}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
              <Link
                href="/app?demo=1"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-ink-200 bg-white px-6 py-3.5 text-base font-semibold text-ink-800 shadow-sm transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:bg-brand-50/50"
              >
                <Sparkles className="h-4 w-4 text-brand-500" aria-hidden="true" />
                {t.hero.ctaSecondary}
              </Link>
            </div>

            <p className="mt-5 flex items-center gap-2 text-sm text-ink-500">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
              {t.hero.note}
            </p>

            <dl className="mt-10 grid max-w-lg grid-cols-3 gap-6 border-t border-ink-200/70 pt-7">
              {[
                { value: t.hero.stat1Value, label: t.hero.stat1Label },
                { value: t.hero.stat2Value, label: t.hero.stat2Label },
                { value: t.hero.stat3Value, label: t.hero.stat3Label },
              ].map((stat) => (
                <div key={stat.label} className="flex flex-col-reverse gap-1">
                  <dt className="text-xs leading-snug text-ink-500 sm:text-sm">{stat.label}</dt>
                  <dd className="font-display text-2xl font-extrabold tracking-tight text-ink-950 sm:text-3xl">
                    {stat.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Maqueta del producto */}
          <div className="animate-fade-up [animation-delay:140ms]">
            <HeroMock />
          </div>
        </div>
      </div>

      {/* Barra de confianza */}
      <div className="relative border-y border-ink-100 bg-white/70 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-5 px-4 py-8 sm:px-6 md:flex-row md:justify-between lg:px-8">
          <p className="text-center text-xs font-semibold uppercase tracking-[0.16em] text-ink-400 md:text-left">
            {t.trust.label}
          </p>
          <ul className="flex flex-wrap items-center justify-center gap-x-10 gap-y-4">
            {t.trust.items.map((item, index) => {
              const Icon = TRUST_ICONS[index] ?? FileText;
              return (
                <li key={item} className="flex items-center gap-2 text-ink-400">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  <span className="font-display text-lg font-bold tracking-tight">{item}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
