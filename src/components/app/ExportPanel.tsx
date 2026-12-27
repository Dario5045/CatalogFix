'use client';

import { useMemo } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Lock,
  ShoppingBag,
  Store,
} from 'lucide-react';
import { useI18n } from '@/i18n/provider';
import { buildExportTable } from '@/lib/analysis/export';
import type { CatalogTable, ExportFormat, Platform } from '@/lib/analysis/types';
import { cn } from '@/lib/cn';

interface ExportPanelProps {
  table: CatalogTable;
  errors: number;
  warnings: number;
  canUseXlsx: boolean;
  platform: Platform;
  format: ExportFormat;
  exporting: boolean;
  lastExport: { file: string } | null;
  onPlatformChange: (platform: Platform) => void;
  onFormatChange: (format: ExportFormat) => void;
  onDownload: () => void;
}

const PLATFORMS: Array<{ id: Platform; icon: typeof ShoppingBag; label: 'platformShopify' | 'platformWoo' | 'platformGeneric'; hint: 'platformHintShopify' | 'platformHintWoo' | 'platformHintGeneric' }> = [
  { id: 'shopify', icon: ShoppingBag, label: 'platformShopify', hint: 'platformHintShopify' },
  { id: 'woocommerce', icon: Store, label: 'platformWoo', hint: 'platformHintWoo' },
  { id: 'generic', icon: FileText, label: 'platformGeneric', hint: 'platformHintGeneric' },
];

/** Panel de exportación: plataforma de destino, formato y descarga. */
export function ExportPanel({
  table,
  errors,
  warnings,
  canUseXlsx,
  platform,
  format,
  exporting,
  lastExport,
  onPlatformChange,
  onFormatChange,
  onDownload,
}: ExportPanelProps) {
  const { t, fmt } = useI18n();
  const e = t.app.exportPanel;

  const exportTable = useMemo(() => buildExportTable(table, platform), [table, platform]);
  const selectedPlatform = PLATFORMS.find((item) => item.id === platform) ?? PLATFORMS[0];

  return (
    <section className="rounded-2xl border border-ink-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <h2 className="font-display text-lg font-bold tracking-tight text-ink-950">{e.title}</h2>
      <p className="mt-1 text-xs leading-relaxed text-ink-500">{e.subtitle}</p>

      {/* Plataforma */}
      <p className="mt-4 text-[11px] font-bold uppercase tracking-wider text-ink-400">{e.platform}</p>
      <div className="mt-2 grid grid-cols-3 gap-2" role="group" aria-label={e.platform}>
        {PLATFORMS.map((item) => {
          const Icon = item.icon;
          const active = platform === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              onClick={() => onPlatformChange(item.id)}
              className={cn(
                'flex flex-col items-center gap-1.5 rounded-xl border px-2 py-2.5 text-xs font-semibold transition-all',
                active
                  ? 'border-brand-500 bg-brand-50 text-brand-700 ring-2 ring-brand-500/15'
                  : 'border-ink-200 bg-white text-ink-600 hover:border-ink-300 hover:text-ink-900',
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {e[item.label]}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-ink-500">{e[selectedPlatform.hint]}</p>

      {/* Formato */}
      <p className="mt-4 text-[11px] font-bold uppercase tracking-wider text-ink-400">{e.format}</p>
      <div className="mt-2 grid grid-cols-2 gap-2" role="group" aria-label={e.format}>
        <button
          type="button"
          aria-pressed={format === 'csv'}
          onClick={() => onFormatChange('csv')}
          className={cn(
            'flex flex-col items-start gap-0.5 rounded-xl border px-3 py-2.5 text-left transition-all',
            format === 'csv'
              ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-500/15'
              : 'border-ink-200 bg-white hover:border-ink-300',
          )}
        >
          <span className={cn('text-sm font-semibold', format === 'csv' ? 'text-brand-700' : 'text-ink-800')}>
            {e.formatCsv}
          </span>
          <span className="text-[11px] leading-snug text-ink-500">{e.formatCsvHint}</span>
        </button>
        <button
          type="button"
          aria-pressed={format === 'xlsx'}
          onClick={() => onFormatChange('xlsx')}
          className={cn(
            'flex flex-col items-start gap-0.5 rounded-xl border px-3 py-2.5 text-left transition-all',
            format === 'xlsx'
              ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-500/15'
              : 'border-ink-200 bg-white hover:border-ink-300',
          )}
        >
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-800">
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            {e.formatXlsx}
            {!canUseXlsx && (
              <span className="inline-flex items-center gap-0.5 rounded bg-ink-950 px-1 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">
                <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                Pro
              </span>
            )}
          </span>
          <span className="text-[11px] leading-snug text-ink-500">{e.formatXlsxHint}</span>
        </button>
      </div>

      {/* Estado de validación */}
      <div
        className={cn(
          'mt-4 flex items-start gap-2 rounded-xl px-3 py-2.5 text-xs leading-relaxed ring-1 ring-inset',
          errors > 0
            ? 'bg-red-50 text-red-700 ring-red-100'
            : warnings > 0
              ? 'bg-amber-50 text-amber-800 ring-amber-100'
              : 'bg-emerald-50 text-emerald-700 ring-emerald-100',
        )}
      >
        {errors > 0 ? (
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        ) : warnings > 0 ? (
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        ) : (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        )}
        <span>
          {errors > 0
            ? fmt(e.pendingErrors, { count: errors })
            : warnings > 0
              ? fmt(e.pendingWarnings, { count: warnings })
              : e.ready}
        </span>
      </div>

      {/* Descarga */}
      <button
        type="button"
        onClick={onDownload}
        disabled={exporting}
        className="group mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-violet-600 px-5 py-3 text-sm font-semibold text-white shadow-glow transition-all hover:-translate-y-0.5 hover:from-brand-700 hover:to-violet-700 disabled:pointer-events-none disabled:opacity-70"
      >
        {exporting ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Download className="h-4 w-4 transition-transform group-hover:translate-y-0.5" aria-hidden="true" />
        )}
        {exporting ? e.exporting : e.download}
      </button>

      <p className="mt-2.5 text-center text-[11px] text-ink-500">
        {fmt(e.rowsInfo, { products: table.rows.length, columns: exportTable.headers.length })}
      </p>

      {lastExport && (
        <p className="mt-3 flex items-start justify-center gap-1.5 text-center text-[11px] font-medium text-emerald-700">
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {fmt(e.done, { file: lastExport.file })}
        </p>
      )}
    </section>
  );
}
