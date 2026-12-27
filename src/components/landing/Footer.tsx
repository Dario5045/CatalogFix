'use client';

import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { useI18n } from '@/i18n/provider';
import { Logo } from '@/components/ui/Logo';

export function Footer() {
  const { t, fmt } = useI18n();

  const productLinks = [
    { href: '#features', label: t.footer.linkFeatures },
    { href: '#how-it-works', label: t.footer.linkHowItWorks },
    { href: '#pricing', label: t.footer.linkPricing },
    { href: '#faq', label: t.footer.linkFaq },
  ];

  return (
    <footer className="border-t border-ink-100 bg-ink-50/50">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-[1.6fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink-600">{t.footer.tagline}</p>
            <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-ink-500">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
              {t.footer.privacy}
            </p>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-ink-400">{t.footer.productTitle}</h3>
            <ul className="mt-4 space-y-2.5">
              {productLinks.map((link) => (
                <li key={link.href}>
                  <a href={link.href} className="text-sm text-ink-600 transition-colors hover:text-ink-950">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-ink-400">{t.footer.startTitle}</h3>
            <ul className="mt-4 space-y-2.5">
              <li>
                <Link href="/app" className="text-sm font-medium text-brand-700 transition-colors hover:text-brand-800">
                  {t.footer.linkAnalyze}
                </Link>
              </li>
              <li>
                <Link href="/app?demo=1" className="text-sm text-ink-600 transition-colors hover:text-ink-950">
                  {t.footer.linkSample}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-ink-200/70 pt-6 text-xs text-ink-500 sm:flex-row sm:items-center sm:justify-between">
          <p>{fmt(t.footer.rights, { year: new Date().getFullYear() })}</p>
          <p>CatalogFix · CSV · Excel · Shopify · WooCommerce</p>
        </div>
      </div>
    </footer>
  );
}
