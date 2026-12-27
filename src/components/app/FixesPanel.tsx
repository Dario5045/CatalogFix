'use client';

import { AlertTriangle, Lock, Sparkles, Undo2, Wrench } from 'lucide-react';
import { useI18n } from '@/i18n/provider';

interface FixesPanelProps {
  basicFixable: number;
  advancedFixable: number;
  /** Problemas de fila que requieren edición manual. */
  manualCount: number;
  canUseAdvanced: boolean;
  hasHistory: boolean;
  onApplyBasic: () => void;
  onApplyAdvanced: () => void;
  onUnlockPro: () => void;
  onUndo: () => void;
}

/** Panel lateral con las correcciones automáticas agrupadas por tipo. */
export function FixesPanel({
  basicFixable,
  advancedFixable,
  manualCount,
  canUseAdvanced,
  hasHistory,
  onApplyBasic,
  onApplyAdvanced,
  onUnlockPro,
  onUndo,
}: FixesPanelProps) {
  const { t, fmt } = useI18n();
  const nothingToFix = basicFixable === 0 && advancedFixable === 0;

  return (
    <section className="rounded-2xl border border-ink-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <h2 className="font-display text-lg font-bold tracking-tight text-ink-950">{t.app.fixes.title}</h2>
      <p className="mt-1 text-xs leading-relaxed text-ink-500">{t.app.fixes.subtitle}</p>

      {nothingToFix ? (
        <p className="mt-4 rounded-xl bg-ink-50 px-4 py-3 text-sm text-ink-600">{t.app.fixes.none}</p>
      ) : (
        <div className="mt-4 space-y-3">
          {/* Correcciones básicas */}
          <div className="rounded-xl border border-ink-200/80 bg-ink-50/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-ink-900">{t.app.fixes.basicTitle}</h3>
              <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-ink-600 ring-1 ring-inset ring-ink-200">
                {fmt(t.app.fixes.basicCount, { count: basicFixable })}
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-500">{t.app.fixes.basicNote}</p>
            <button
              type="button"
              onClick={onApplyBasic}
              disabled={basicFixable === 0}
              className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-ink-950 px-4 py-2.5 text-sm font-semibold text-white transition-all hover:-translate-y-0.5 hover:bg-brand-700 disabled:pointer-events-none disabled:opacity-40"
            >
              <Wrench className="h-4 w-4" aria-hidden="true" />
              {t.app.fixes.applyBasic}
            </button>
          </div>

          {/* Correcciones avanzadas */}
          <div
            className={
              canUseAdvanced
                ? 'rounded-xl border border-brand-200 bg-gradient-to-br from-brand-50/80 to-violet-50/60 p-4'
                : 'rounded-xl border border-ink-200 bg-white p-4'
            }
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="inline-flex items-center gap-2 text-sm font-bold text-ink-900">
                {t.app.fixes.advancedTitle}
                {!canUseAdvanced && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-ink-950 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    Pro
                  </span>
                )}
              </h3>
              <span
                className={
                  canUseAdvanced
                    ? 'rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-brand-700 ring-1 ring-inset ring-brand-200'
                    : 'rounded-full bg-ink-100 px-2 py-0.5 text-[11px] font-semibold text-ink-600'
                }
              >
                {fmt(t.app.fixes.advancedCount, { count: advancedFixable })}
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-500">{t.app.fixes.advancedNote}</p>

            {advancedFixable > 0 ? (
              canUseAdvanced ? (
                <button
                  type="button"
                  onClick={onApplyAdvanced}
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-glow transition-all hover:-translate-y-0.5 hover:bg-brand-700"
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  {t.app.fixes.applyAll}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onUnlockPro}
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-ink-950 px-4 py-2.5 text-sm font-semibold text-white transition-all hover:-translate-y-0.5 hover:bg-brand-700"
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  {t.app.fixes.applyAdvancedPro}
                </button>
              )
            ) : (
              <p className="mt-3 text-xs text-ink-400">{t.app.fixes.noFixLeft}</p>
            )}
          </div>
        </div>
      )}

      {manualCount > 0 && (
        <p className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-800 ring-1 ring-inset ring-amber-100">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {fmt(t.app.fixes.remainingNote, { count: manualCount })}
        </p>
      )}

      {hasHistory && (
        <button
          type="button"
          onClick={onUndo}
          className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-ink-200 bg-white px-4 py-2.5 text-sm font-semibold text-ink-700 transition-colors hover:border-ink-300 hover:bg-ink-50"
        >
          <Undo2 className="h-4 w-4" aria-hidden="true" />
          {t.app.fixes.undo}
        </button>
      )}
    </section>
  );
}
