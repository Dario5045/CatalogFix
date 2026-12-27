'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil } from 'lucide-react';
import { useI18n } from '@/i18n/provider';
import { FIELD_KEYS } from '@/lib/analysis/normalize';
import type { AnalysisResult, CatalogTable, FieldKey, Issue } from '@/lib/analysis/types';
import { cn } from '@/lib/cn';

const PAGE_SIZE = 20;

export interface EditRequest {
  row: number;
  col: number;
  nonce: number;
}

interface PreviewTableProps {
  table: CatalogTable;
  analysis: AnalysisResult;
  describe: (issue: Issue) => string;
  onEdit: (row: number, col: number, value: string) => void;
  editRequest: EditRequest | null;
  /** Cambia cada vez que se aplica una corrección: cierra la edición activa. */
  resetToken: number;
}

interface EditingCell {
  row: number;
  col: number;
}

/** Tabla de productos con resaltado de celdas problemáticas y edición en línea. */
export function PreviewTable({ table, analysis, describe, onEdit, editRequest, resetToken }: PreviewTableProps) {
  const { t, fmt } = useI18n();
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<EditingCell | null>(null);
  const [draft, setDraft] = useState('');

  const total = table.rows.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // Al cambiar de archivo o aplicar correcciones se cancela la edición activa.
  useEffect(() => {
    setEditing(null);
  }, [resetToken]);

  // Mantiene la página dentro de rango si se eliminan filas.
  useEffect(() => {
    setPage((current) => Math.min(current, Math.max(0, Math.ceil(total / PAGE_SIZE) - 1)));
  }, [total]);

  // Solicitud externa para editar una celda concreta (botón "Editar" en Problemas).
  useEffect(() => {
    if (!editRequest) return;
    const { row, col } = editRequest;
    if (row < 0 || row >= table.rows.length) return;
    setPage(Math.floor(row / PAGE_SIZE));
    setEditing({ row, col });
    setDraft(table.rows[row]?.[col] ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editRequest?.nonce]);

  const fieldByColumn = useMemo(() => {
    const map: Partial<Record<number, FieldKey>> = {};
    for (const field of FIELD_KEYS) {
      const col = table.mapping[field];
      if (col !== undefined) map[col] = field;
    }
    return map;
  }, [table.mapping]);

  const startEditing = useCallback(
    (row: number, col: number) => {
      setEditing({ row, col });
      setDraft(table.rows[row]?.[col] ?? '');
    },
    [table.rows],
  );

  const commit = useCallback(() => {
    if (!editing) return;
    const current = table.rows[editing.row]?.[editing.col] ?? '';
    if (draft !== current) onEdit(editing.row, editing.col, draft);
    setEditing(null);
  }, [editing, draft, table.rows, onEdit]);

  const cancel = useCallback(() => setEditing(null), []);

  const start = page * PAGE_SIZE;
  const visibleRows = table.rows.slice(start, start + PAGE_SIZE);
  const from = total === 0 ? 0 : start + 1;
  const to = Math.min(start + PAGE_SIZE, total);

  return (
    <div>
      {/* Leyenda y ayuda */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-ink-600">{t.app.preview.subtitle}</p>
        <div className="flex shrink-0 items-center gap-4 text-xs text-ink-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-red-400" aria-hidden="true" />
            {t.app.preview.legendError}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" aria-hidden="true" />
            {t.app.preview.legendWarning}
          </span>
        </div>
      </div>

      {total === 0 ? (
        <p className="mt-4 rounded-2xl border border-dashed border-ink-200 px-4 py-10 text-center text-sm text-ink-500">
          {t.app.preview.empty}
        </p>
      ) : (
        <>
          <div className="mt-4 overflow-x-auto rounded-2xl border border-ink-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] scrollbar-thin">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-ink-200 bg-ink-50/80">
                  <th scope="col" className="w-12 px-3 py-3 text-center text-[11px] font-semibold uppercase tracking-wider text-ink-400">
                    #
                  </th>
                  {table.headers.map((header, col) => {
                    const field = fieldByColumn[col];
                    return (
                      <th key={`${header}-${col}`} scope="col" className="whitespace-nowrap px-2 py-2.5 font-semibold">
                        <span className="block max-w-[220px] truncate text-xs font-bold text-ink-800" title={header}>
                          {header || '—'}
                        </span>
                        {field ? (
                          <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-wider text-brand-600">
                            {t.fields[field]}
                          </span>
                        ) : (
                          <span className="mt-0.5 block text-[10px] font-medium uppercase tracking-wider text-ink-400">
                            {t.app.preview.unmapped}
                          </span>
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {visibleRows.map((row, offset) => {
                  const rowIndex = start + offset;
                  const rowStatus = analysis.rowStatus[rowIndex] ?? 'ok';
                  return (
                    <tr
                      key={rowIndex}
                      className={cn(
                        'align-top transition-colors',
                        rowStatus === 'error' ? 'bg-red-50/25' : rowStatus === 'warning' ? 'bg-amber-50/20' : 'hover:bg-ink-50/50',
                      )}
                    >
                      <td className="px-3 py-2 text-center">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tabular-nums text-ink-400">
                          <span
                            className={cn(
                              'h-1.5 w-1.5 rounded-full',
                              rowStatus === 'error'
                                ? 'bg-red-500'
                                : rowStatus === 'warning'
                                  ? 'bg-amber-400'
                                  : 'bg-emerald-400',
                            )}
                            aria-hidden="true"
                          />
                          {rowIndex + 2}
                        </span>
                      </td>
                      {table.headers.map((_, col) => {
                        const value = row[col] ?? '';
                        const severity = analysis.cellSeverity[`${rowIndex}:${col}`];
                        const cellIssues = (analysis.issuesByRow[rowIndex] ?? []).filter((issue) => issue.column === col);
                        const tooltip = cellIssues.length > 0 ? cellIssues.map(describe).join('\n') : undefined;
                        const isEditing = editing?.row === rowIndex && editing?.col === col;

                        return (
                          <td key={col} className="px-1 py-1">
                            {isEditing ? (
                              <input
                                autoFocus
                                value={draft}
                                onChange={(event) => setDraft(event.target.value)}
                                onBlur={commit}
                                onKeyDown={(event) => {
                                  if (event.key === 'Enter') {
                                    event.preventDefault();
                                    commit();
                                  } else if (event.key === 'Escape') {
                                    event.preventDefault();
                                    cancel();
                                  }
                                }}
                                aria-label={`${table.headers[col]} · ${fmt(t.app.issuesPanel.row, { row: rowIndex + 2 })}`}
                                title={t.app.preview.editingHint}
                                className={cn(
                                  'block w-full min-w-[130px] rounded-lg border-0 bg-white px-2 py-1.5 text-[13px] text-ink-900 shadow-sm outline-none ring-2',
                                  severity === 'error'
                                    ? 'ring-red-400'
                                    : severity === 'warning'
                                      ? 'ring-amber-400'
                                      : 'ring-brand-500',
                                )}
                              />
                            ) : (
                              <button
                                type="button"
                                onClick={() => startEditing(rowIndex, col)}
                                title={tooltip ?? value}
                                className={cn(
                                  'group flex w-full min-w-[72px] max-w-[320px] items-center justify-between gap-1.5 rounded-lg px-2 py-1.5 text-left text-[13px] transition-colors',
                                  severity === 'error'
                                    ? 'bg-red-50 font-medium text-red-700 ring-1 ring-inset ring-red-200 hover:bg-red-100/80'
                                    : severity === 'warning'
                                      ? 'bg-amber-50 font-medium text-amber-800 ring-1 ring-inset ring-amber-200 hover:bg-amber-100/80'
                                      : 'text-ink-700 hover:bg-ink-100/80',
                                )}
                              >
                                <span className="block truncate">
                                  {value.trim() === '' ? <span className="text-ink-300">—</span> : value}
                                </span>
                                <Pencil
                                  className="h-3 w-3 shrink-0 text-ink-300 opacity-0 transition-opacity group-hover:opacity-100"
                                  aria-hidden="true"
                                />
                              </button>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pie: rango y paginación */}
          <div className="mt-4 flex flex-col items-center justify-between gap-3 sm:flex-row">
            <p className="text-xs text-ink-500">
              {fmt(t.app.preview.range, { from, to, total })}
              <span className="mx-1.5 text-ink-300">·</span>
              {t.app.preview.editingHint}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((current) => Math.max(0, current - 1))}
                disabled={page === 0}
                className="inline-flex items-center gap-1 rounded-lg border border-ink-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-ink-700 transition-colors hover:border-brand-300 hover:bg-brand-50 disabled:pointer-events-none disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                {t.app.preview.prev}
              </button>
              <span className="min-w-[92px] text-center text-xs font-medium text-ink-600">
                {fmt(t.app.preview.page, { page: page + 1, pages })}
              </span>
              <button
                type="button"
                onClick={() => setPage((current) => Math.min(pages - 1, current + 1))}
                disabled={page >= pages - 1}
                className="inline-flex items-center gap-1 rounded-lg border border-ink-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-ink-700 transition-colors hover:border-brand-300 hover:bg-brand-50 disabled:pointer-events-none disabled:opacity-40"
              >
                {t.app.preview.next}
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
