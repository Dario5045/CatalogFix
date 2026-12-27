'use client';

import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Lock, Pencil, Wrench } from 'lucide-react';
import { useI18n } from '@/i18n/provider';
import type { Issue, IssueSeverity } from '@/lib/analysis/types';
import { cn } from '@/lib/cn';

type FilterKey = 'all' | 'error' | 'warning' | 'fixable';

const PAGE_STEP = 25;

const FILTERS: Array<{ key: FilterKey; icon?: typeof AlertCircle }> = [
  { key: 'all' },
  { key: 'error', icon: AlertCircle },
  { key: 'warning', icon: AlertTriangle },
  { key: 'fixable', icon: Wrench },
];

interface IssuesPanelProps {
  issues: Issue[];
  /** Permite correcciones avanzadas (plan Pro). */
  canUseAdvanced: boolean;
  /** Texto traducido del problema. */
  describe: (issue: Issue) => string;
  onFix: (issue: Issue) => void;
  onEditCell: (row: number, col: number) => void;
}

function severityIcon(severity: IssueSeverity) {
  return severity === 'error' ? AlertCircle : AlertTriangle;
}

/** Lista filtrable de problemas detectados con sus acciones de corrección. */
export function IssuesPanel({ issues, canUseAdvanced, describe, onFix, onEditCell }: IssuesPanelProps) {
  const { t, fmt } = useI18n();
  const [filter, setFilter] = useState<FilterKey>('all');
  const [visible, setVisible] = useState(PAGE_STEP);

  useEffect(() => {
    setVisible(PAGE_STEP);
  }, [filter, issues.length]);

  const counts = useMemo<Record<FilterKey, number>>(
    () => ({
      all: issues.length,
      error: issues.filter((issue) => issue.severity === 'error').length,
      warning: issues.filter((issue) => issue.severity === 'warning').length,
      fixable: issues.filter((issue) => issue.fixable && (!issue.advanced || canUseAdvanced)).length,
    }),
    [issues, canUseAdvanced],
  );

  const filtered = useMemo(() => {
    // Los problemas estructurales (sin fila) se muestran siempre primero.
    const sorted = [...issues].sort((a, b) => {
      if (a.row === undefined && b.row !== undefined) return -1;
      if (a.row !== undefined && b.row === undefined) return 1;
      if ((a.row ?? -1) !== (b.row ?? -1)) return (a.row ?? -1) - (b.row ?? -1);
      return (a.column ?? 0) - (b.column ?? 0);
    });
    switch (filter) {
      case 'error':
        return sorted.filter((issue) => issue.severity === 'error');
      case 'warning':
        return sorted.filter((issue) => issue.severity === 'warning');
      case 'fixable':
        return sorted.filter((issue) => issue.fixable && (!issue.advanced || canUseAdvanced));
      default:
        return sorted;
    }
  }, [issues, filter, canUseAdvanced]);

  if (issues.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-emerald-200 bg-gradient-to-b from-emerald-50/70 to-white px-6 py-14 text-center">
        <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
          <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
        </span>
        <h3 className="mt-4 font-display text-xl font-bold tracking-tight text-ink-950">{t.app.issuesPanel.allClear}</h3>
        <p className="mt-1.5 max-w-md text-sm leading-relaxed text-ink-600">{t.app.issuesPanel.allClearDesc}</p>
      </div>
    );
  }

  const filterLabel: Record<FilterKey, string> = {
    all: t.app.issuesPanel.filterAll,
    error: t.app.issuesPanel.filterErrors,
    warning: t.app.issuesPanel.filterWarnings,
    fixable: t.app.issuesPanel.filterFixable,
  };

  return (
    <div>
      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t.app.issuesPanel.title}>
        {FILTERS.map(({ key, icon: Icon }) => {
          const active = filter === key;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(key)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
                active
                  ? 'border-ink-950 bg-ink-950 text-white'
                  : 'border-ink-200 bg-white text-ink-600 hover:border-ink-300 hover:text-ink-950',
              )}
            >
              {Icon && <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
              {filterLabel[key]}
              <span className={cn('rounded-full px-1.5 text-[11px] tabular-nums', active ? 'bg-white/15' : 'bg-ink-100')}>
                {counts[key]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Lista */}
      {filtered.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-ink-200 px-4 py-8 text-center text-sm text-ink-500">
          {t.app.issuesPanel.filterEmpty}
        </p>
      ) : (
        <ul className="mt-4 space-y-2">
          {filtered.slice(0, visible).map((issue) => {
            const Icon = severityIcon(issue.severity);
            const isError = issue.severity === 'error';
            const lockedAdvanced = Boolean(issue.fixable && issue.advanced && !canUseAdvanced);
            const rowLabel =
              issue.row === undefined ? t.app.issuesPanel.fileLevel : fmt(t.app.issuesPanel.row, { row: issue.row + 2 });
            const isStructural = issue.row === undefined;
            const canEdit =
              !issue.fixable && issue.row !== undefined && issue.column !== undefined;

            return (
              <li
                key={issue.id}
                className={cn(
                  'flex flex-col gap-3 rounded-2xl border bg-white px-4 py-3 sm:flex-row sm:items-start sm:justify-between',
                  isError ? 'border-red-100' : 'border-ink-200/80',
                )}
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span
                    className={cn(
                      'mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
                      isError ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-600',
                    )}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm leading-relaxed text-ink-800">{describe(issue)}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span
                        className={cn(
                          'inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-semibold',
                          isError ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-700',
                        )}
                      >
                        {isError ? t.severity.error : t.severity.warning}
                      </span>
                      <span
                        className={cn(
                          'inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-medium',
                          isStructural ? 'bg-ink-100 text-ink-600' : 'bg-ink-50 text-ink-500',
                        )}
                      >
                        {rowLabel}
                      </span>
                      {lockedAdvanced && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-ink-950 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          {t.app.fixes.lockedHint}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2 pl-10 sm:pl-0">
                  {issue.fixable ? (
                    <button
                      type="button"
                      onClick={() => onFix(issue)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                        lockedAdvanced
                          ? 'bg-ink-950 text-white hover:bg-brand-700'
                          : 'border border-ink-200 bg-white text-ink-800 hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700',
                      )}
                    >
                      {lockedAdvanced ? (
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {lockedAdvanced ? t.app.fixes.lockedHint : t.app.issuesPanel.fix}
                    </button>
                  ) : canEdit ? (
                    <button
                      type="button"
                      onClick={() => onEditCell(issue.row as number, issue.column as number)}
                      title={t.app.issuesPanel.noFix}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-ink-200 bg-white px-3 py-1.5 text-xs font-semibold text-ink-800 transition-colors hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      {t.app.issuesPanel.edit}
                    </button>
                  ) : (
                    <span className="text-[11px] font-medium text-ink-400" title={t.app.issuesPanel.noFix}>
                      {t.app.issuesPanel.manual}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {filtered.length > visible && (
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            onClick={() => setVisible((value) => value + PAGE_STEP)}
            className="rounded-xl border border-ink-200 bg-white px-4 py-2 text-xs font-semibold text-ink-700 transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
          >
            {fmt(t.app.issuesPanel.showMore, { count: Math.min(PAGE_STEP, filtered.length - visible) })}
          </button>
        </div>
      )}
    </div>
  );
}
