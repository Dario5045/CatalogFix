'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Sparkles } from 'lucide-react';
import { useI18n } from '@/i18n/provider';
import { usePlan } from '@/components/providers/PlanProvider';
import { PLANS } from '@/lib/plans';
import type { PlanId } from '@/lib/plans';
import { cn } from '@/lib/cn';

const CARD_ORDER: PlanId[] = ['free', 'pro', 'business'];

export function Pricing() {
  const { t, fmt } = useI18n();
  const { plan, openCheckout } = usePlan();
  const [yearly, setYearly] = useState(false);

  const planCopy = {
    free: t.pricing.free,
    pro: t.pricing.pro,
    business: t.pricing.business,
  } as const;

  return (
    <section id="pricing" className="relative scroll-mt-20 bg-gradient-to-b from-white via-ink-50/60 to-white py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-600">{t.pricing.eyebrow}</p>
          <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-ink-950 sm:text-4xl">
            {t.pricing.title}
          </h2>
          <p className="mt-4 text-base leading-relaxed text-ink-600 sm:text-lg">{t.pricing.subtitle}</p>

          {/* Selector de facturación */}
          <div
            className="mt-8 inline-flex items-center rounded-full border border-ink-200 bg-white p-1 shadow-sm"
            role="group"
            aria-label={t.pricing.eyebrow}
          >
            <button
              type="button"
              onClick={() => setYearly(false)}
              aria-pressed={!yearly}
              className={cn(
                'rounded-full px-4 py-2 text-sm font-semibold transition-colors',
                !yearly ? 'bg-ink-950 text-white' : 'text-ink-600 hover:text-ink-950',
              )}
            >
              {t.pricing.monthly}
            </button>
            <button
              type="button"
              onClick={() => setYearly(true)}
              aria-pressed={yearly}
              className={cn(
                'inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors',
                yearly ? 'bg-ink-950 text-white' : 'text-ink-600 hover:text-ink-950',
              )}
            >
              {t.pricing.yearly}
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-[11px] font-bold',
                  yearly ? 'bg-emerald-400/20 text-emerald-300' : 'bg-emerald-100 text-emerald-700',
                )}
              >
                {t.pricing.save}
              </span>
            </button>
          </div>
        </div>

        <div className="mx-auto mt-14 grid max-w-md items-stretch gap-6 lg:max-w-none lg:grid-cols-3 lg:gap-6">
          {CARD_ORDER.map((id) => {
            const limits = PLANS[id];
            const copy = planCopy[id];
            const featured = id === 'pro';
            const badge = 'badge' in copy ? copy.badge : null;

            let amount: string;
            let note: string | null = null;
            if (limits.priceMonthly === 0) {
              amount = '0';
            } else if (yearly) {
              const perMonth = limits.priceYearly / 12;
              amount = Number.isInteger(perMonth) ? String(perMonth) : perMonth.toFixed(2);
              note = fmt(t.pricing.billedYearly, { price: limits.priceYearly });
            } else {
              amount = String(limits.priceMonthly);
            }

            const isCurrent = plan === id;
            const includedInBusiness = plan === 'business' && id === 'pro';
            const ctaDisabled = isCurrent || includedInBusiness;
            const ctaLabel = isCurrent
              ? t.pricing.current
              : includedInBusiness
                ? fmt(t.pricing.included, { plan: t.planNames.business })
                : copy.cta;
            const ctaClass = cn(
              'group mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition-all',
              featured
                ? 'bg-white text-ink-950 shadow-lg'
                : id === 'free'
                  ? 'bg-ink-950 text-white'
                  : 'border border-ink-300 bg-white text-ink-900',
              ctaDisabled
                ? 'cursor-default opacity-60'
                : featured
                  ? 'hover:-translate-y-0.5 hover:bg-brand-50'
                  : id === 'free'
                    ? 'hover:-translate-y-0.5 hover:bg-brand-700'
                    : 'hover:-translate-y-0.5 hover:border-brand-400 hover:bg-brand-50/50',
            );

            return (
              <div
                key={id}
                className={cn(
                  'relative flex flex-col rounded-3xl p-7 sm:p-8',
                  featured
                    ? 'bg-ink-950 text-white shadow-lift ring-1 ring-brand-500/50 lg:-my-3 lg:py-11'
                    : 'border border-ink-200/90 bg-white text-ink-900 shadow-soft',
                )}
              >
                {featured && (
                  <>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl"
                    >
                      <div className="absolute -right-16 -top-20 h-56 w-56 rounded-full bg-brand-600/40 blur-3xl" />
                      <div className="absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-violet-600/25 blur-3xl" />
                    </div>
                    {badge && (
                      <span className="absolute -top-3.5 left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-r from-brand-500 to-violet-500 px-4 py-1.5 text-xs font-bold text-white shadow-glow">
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        {badge}
                      </span>
                    )}
                  </>
                )}

                <div className="relative">
                  <h3
                    className={cn(
                      'font-display text-xl font-bold tracking-tight',
                      featured ? 'text-white' : 'text-ink-950',
                    )}
                  >
                    {copy.name}
                  </h3>
                  <p className={cn('mt-1.5 min-h-[2.5rem] text-sm leading-relaxed', featured ? 'text-ink-300' : 'text-ink-500')}>
                    {copy.tagline}
                  </p>

                  <div className="mt-6 flex items-end gap-1.5">
                    <span
                      className={cn(
                        'font-display text-5xl font-extrabold tracking-tight',
                        featured ? 'text-white' : 'text-ink-950',
                      )}
                    >
                      ${amount}
                    </span>
                    <span className={cn('pb-1.5 text-sm font-medium', featured ? 'text-ink-300' : 'text-ink-500')}>
                      {t.pricing.perMonth}
                    </span>
                  </div>
                  <p
                    className={cn(
                      'mt-1.5 min-h-[1.25rem] text-xs',
                      featured ? 'text-brand-200' : 'text-ink-500',
                    )}
                  >
                    {note}
                  </p>

                  {id === 'free' ? (
                    <Link href="/app" className={ctaClass}>
                      {ctaLabel}
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                    </Link>
                  ) : (
                    <button
                      type="button"
                      disabled={ctaDisabled}
                      onClick={() => openCheckout(id, yearly ? 'yearly' : 'monthly')}
                      className={ctaClass}
                    >
                      {ctaLabel}
                      {!ctaDisabled && (
                        <ArrowRight
                          className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  )}
                </div>

                <ul className={cn('relative mt-7 space-y-3 border-t pt-6', featured ? 'border-white/10' : 'border-ink-100')}>
                  {copy.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5 text-sm leading-snug">
                      <span
                        className={cn(
                          'mt-0.5 inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full',
                          featured ? 'bg-emerald-400/20 text-emerald-300' : 'bg-emerald-50 text-emerald-600',
                        )}
                      >
                        <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
                      </span>
                      <span className={featured ? 'text-ink-200' : 'text-ink-700'}>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        <p className="mx-auto mt-10 max-w-2xl text-center text-xs leading-relaxed text-ink-500 sm:text-sm">
          {t.pricing.footnote}
        </p>
      </div>
    </section>
  );
}
