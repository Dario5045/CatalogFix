'use client';

import { AlertCircle, AlertTriangle, CheckCircle2, FileSpreadsheet } from 'lucide-react';
import { useI18n } from '@/i18n/provider';
import type { AnalysisResult, CatalogTable } from '@/lib/analysis/types';
import { cn } from '@/lib/cn';

/** Tarjetas de resumen del análisis: productos, errores, advertencias y filas listas. */
export function SummaryCards({ table, analysis }: { table: CatalogTable; analysis: AnalysisResult }) {
  const { t, fmt } = useI18n();

  const cards = [
    {
      key: 'products',
      label: t.app.summary.products,
      value: table.rows.length,
      hint: fmt(t.app.summary.productsHint, { count: table.rows.length }),
      icon: FileSpreadsheet,
      iconClass: 'bg-brand-50 text-brand-600 ring-brand-100',
      accent: 'from-brand-500/0',
    },
    {
      key: 'errors',
      label: t.app.summary.errors,
      value: analysis.errors,
      hint: t.app.summary.errorsHint,
      icon: AlertCircle,
      iconClass:
        analysis.errors > 0 ? 'bg-red-50 text-red-600 ring-red-100' : 'bg-ink-100 text-ink-400 ring-ink-200',
      accent: analysis.errors > 0 ? 'from-red-500/70' : 'from-transparent',
    },
    {
      key: 'warnings',
      label: t.app.summary.warnings,
      value: analysis.warnings,
      hint: t.app.summary.warningsHint,
      icon: AlertTriangle,
      iconClass:
        analysis.warnings > 0 ? 'bg-amber-50 text-amber-600 ring-amber-100' : 'bg-ink-100 text-ink-400 ring-ink-200',
      accent: analysis.warnings > 0 ? 'from-amber-400/80' : 'from-transparent',
    },
    {
      key: 'clean',
      label: t.app.summary.clean,
      value: analysis.cleanRows,
      hint: fmt(t.app.summary.cleanHint, { count: analysis.cleanRows, total: table.rows.length }),
      icon: CheckCircle2,
      iconClass:
        analysis.cleanRows === table.rows.length
          ? 'bg-emerald-50 text-emerald-600 ring-emerald-100'
          : 'bg-emerald-50/70 text-emerald-600 ring-emerald-100',
      accent: 'from-emerald-500/70',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.key}
            className="relative overflow-hidden rounded-2xl border border-ink-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5"
          >
            <span className={cn('absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r to-transparent', card.accent)} aria-hidden="true" />
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">{card.label}</p>
              <span
                className={cn(
                  'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset',
                  card.iconClass,
                )}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-2 font-display text-3xl font-extrabold tracking-tight text-ink-950">{card.value}</p>
            <p className="mt-1 text-xs leading-snug text-ink-500">{card.hint}</p>
          </div>
        );
      })}
    </div>
  );
}
