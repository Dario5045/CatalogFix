'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  FileSpreadsheet,
  Gem,
  ListChecks,
  Loader2,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { useI18n } from '@/i18n/provider';
import { usePlan } from '@/components/providers/PlanProvider';
import { Logo } from '@/components/ui/Logo';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';
import { Modal } from '@/components/ui/Modal';
import { UploadPanel } from './UploadPanel';
import type { UploadErrorInfo } from './UploadPanel';
import { SummaryCards } from './SummaryCards';
import { IssuesPanel } from './IssuesPanel';
import { PreviewTable } from './PreviewTable';
import type { EditRequest } from './PreviewTable';
import { FixesPanel } from './FixesPanel';
import { ExportPanel } from './ExportPanel';
import { UpgradeModal } from './UpgradeModal';
import { analyzeTable } from '@/lib/analysis/validate';
import { applyAllFixes, applyFixes } from '@/lib/analysis/fixes';
import type { FixOutcome } from '@/lib/analysis/fixes';
import { buildExportTable, downloadBlob, downloadCsv, exportFileName, toCsv, toMatrix } from '@/lib/analysis/export';
import { CatalogParseError } from '@/lib/analysis/types';
import type { CatalogTable, ExportFormat, Issue, Platform } from '@/lib/analysis/types';
import { parseCatalogFile, validateFile } from '@/lib/analysis/parse-file';
import { SAMPLE_FILE_NAME, buildSampleCsv, buildSampleTable } from '@/lib/analysis/sample';
import { detectColumns } from '@/lib/analysis/schema';
import { PLANS, MAX_ROWS_ANY_PLAN } from '@/lib/plans';
import type { PaidPlanId } from '@/lib/plans';
import { formatPlanDate } from '@/lib/format';
import { cn } from '@/lib/cn';

interface Source {
  table: CatalogTable;
  fileName: string;
  isSample: boolean;
}

type ModalState = null | { type: 'limit' } | { type: 'advanced' } | { type: 'xlsx' };

type Tab = 'issues' | 'preview';

/**
 * Espacio de trabajo del analizador: carga del archivo, diagnóstico,
 * correcciones, edición y exportación. Todo ocurre en el navegador.
 */
export function Workspace() {
  const { t, fmt, locale } = useI18n();
  const { plan, limits, entitlement, openCheckout, deactivatePlan } = usePlan();

  const [source, setSource] = useState<Source | null>(null);
  const [history, setHistory] = useState<CatalogTable[]>([]);
  const [tableVersion, setTableVersion] = useState(0);
  const [tab, setTab] = useState<Tab>('issues');
  const [busy, setBusy] = useState(false);
  const [uploadError, setUploadError] = useState<UploadErrorInfo | null>(null);
  const [pending, setPending] = useState<Source | null>(null);
  const [modal, setModal] = useState<ModalState>(null);
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  const [editRequest, setEditRequest] = useState<EditRequest | null>(null);
  const [platform, setPlatform] = useState<Platform>('shopify');
  const [format, setFormat] = useState<ExportFormat>('csv');
  const [exporting, setExporting] = useState(false);
  const [lastExport, setLastExport] = useState<{ file: string } | null>(null);

  const analysis = useMemo(() => (source ? analyzeTable(source.table) : null), [source]);
  const editNonce = useRef(0);
  const toastId = useRef(0);

  const showToast = useCallback((message: string) => {
    toastId.current += 1;
    setToast({ id: toastId.current, message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  /* ------------------------------ Carga de archivos ------------------------------ */

  const commitSource = useCallback((next: Source) => {
    setSource(next);
    setHistory([]);
    setLastExport(null);
    setUploadError(null);
    setPending(null);
    setModal(null);
    setTab('issues');
    setEditRequest(null);
    setTableVersion((value) => value + 1);
  }, []);

  const acceptTable = useCallback(
    (table: CatalogTable, fileName: string, isSample: boolean, force = false) => {
      const rowCount = table.rows.length;
      // Límite técnico del procesamiento en el navegador (el mayor de los planes).
      if (rowCount > MAX_ROWS_ANY_PLAN) {
        setPending(null);
        setModal(null);
        setUploadError({ code: 'too_many_rows', params: { rows: rowCount, max: MAX_ROWS_ANY_PLAN } });
        return;
      }
      // Límite del plan activo: se ofrece mejorar o analizar solo las primeras filas.
      if (!force && rowCount > limits.maxRows) {
        setPending({ table, fileName, isSample });
        setModal({ type: 'limit' });
        return;
      }
      commitSource({ table, fileName, isSample });
    },
    [commitSource, limits.maxRows],
  );

  const handleFile = useCallback(
    async (file: File) => {
      if (busy) return;
      setBusy(true);
      setUploadError(null);
      try {
        validateFile(file);
        const parsed = await parseCatalogFile(file);
        const table: CatalogTable = {
          headers: parsed.headers,
          rows: parsed.rows,
          mapping: detectColumns(parsed.headers),
        };
        acceptTable(table, file.name, false);
      } catch (error) {
        if (error instanceof CatalogParseError) setUploadError({ code: error.code });
        else setUploadError({ code: 'unknown' });
      } finally {
        setBusy(false);
      }
    },
    [acceptTable, busy],
  );

  const handleSample = useCallback(() => {
    setUploadError(null);
    acceptTable(buildSampleTable(), SAMPLE_FILE_NAME, true);
  }, [acceptTable]);

  const handleDownloadSample = useCallback(() => {
    downloadCsv(`\uFEFF${buildSampleCsv()}\r\n`, SAMPLE_FILE_NAME);
  }, []);

  // Si se llega con ?demo=1 se carga el catálogo de ejemplo automáticamente.
  const demoLoaded = useRef(false);
  useEffect(() => {
    if (demoLoaded.current) return;
    demoLoaded.current = true;
    const params = new URLSearchParams(window.location.search);
    if (params.get('demo') === '1' || params.get('demo') === 'true') {
      acceptTable(buildSampleTable(), SAMPLE_FILE_NAME, true);
    }
  }, [acceptTable]);

  const handleReset = useCallback(() => {
    setSource(null);
    setHistory([]);
    setPending(null);
    setUploadError(null);
    setModal(null);
    setLastExport(null);
    setTab('issues');
    setEditRequest(null);
  }, []);

  /* -------------------------------- Correcciones -------------------------------- */

  const commitFixOutcome = useCallback(
    (outcome: FixOutcome) => {
      if (!source || outcome.applied === 0) return;
      setHistory((items) => [...items, source.table]);
      setSource({ ...source, table: outcome.table });
      setLastExport(null);
      setTableVersion((value) => value + 1);
      showToast(fmt(t.app.fixes.appliedToast, { count: outcome.applied }));
    },
    [source, fmt, t, showToast],
  );

  const handleFixIssue = useCallback(
    (issue: Issue) => {
      if (!source) return;
      if (issue.advanced && !limits.advancedFixes) {
        setModal({ type: 'advanced' });
        return;
      }
      const outcome = applyFixes(source.table, [issue], { includeAdvanced: limits.advancedFixes });
      commitFixOutcome(outcome);
    },
    [source, limits.advancedFixes, commitFixOutcome],
  );

  const handleApplyBasic = useCallback(() => {
    if (!source || !analysis) return;
    commitFixOutcome(applyAllFixes(source.table, analysis, { includeAdvanced: false }));
  }, [source, analysis, commitFixOutcome]);

  const handleApplyAdvanced = useCallback(() => {
    if (!source || !analysis) return;
    if (!limits.advancedFixes) {
      setModal({ type: 'advanced' });
      return;
    }
    commitFixOutcome(applyAllFixes(source.table, analysis, { includeAdvanced: true }));
  }, [source, analysis, limits.advancedFixes, commitFixOutcome]);

  const handleUndo = useCallback(() => {
    if (!source || history.length === 0) return;
    const previous = history[history.length - 1];
    setHistory((items) => items.slice(0, -1));
    setSource({ ...source, table: previous });
    setLastExport(null);
    setTableVersion((value) => value + 1);
    showToast(t.app.fixes.revertedToast);
  }, [source, history, showToast, t]);

  /* ------------------------------ Edición en la tabla ------------------------------ */

  const handleEditCell = useCallback(
    (row: number, col: number, value: string) => {
      if (!source) return;
      const current = source.table.rows[row]?.[col] ?? '';
      if (current === value) return;
      const rows = source.table.rows.map((cells, index) => {
        if (index !== row) return cells;
        const copy = cells.slice();
        while (copy.length <= col) copy.push('');
        copy[col] = value;
        return copy;
      });
      setHistory((items) => [...items, source.table]);
      setSource({ ...source, table: { ...source.table, rows } });
      setLastExport(null);
      setTableVersion((value_) => value_ + 1);
    },
    [source],
  );

  const handleEditFromIssue = useCallback((row: number, col: number) => {
    editNonce.current += 1;
    setTab('preview');
    setEditRequest({ row, col, nonce: editNonce.current });
  }, []);

  const describeIssue = useCallback((issue: Issue) => fmt(t.issues[issue.code], issue.params), [fmt, t]);

  /* --------------------------------- Exportación --------------------------------- */

  const handleDownload = useCallback(async () => {
    if (!source || exporting) return;
    if (format === 'xlsx' && !limits.xlsxExport) {
      setModal({ type: 'xlsx' });
      return;
    }
    setExporting(true);
    try {
      const exportTable = buildExportTable(source.table, platform);
      const fileName = exportFileName(platform, format);
      if (format === 'csv') {
        downloadCsv(toCsv(exportTable), fileName);
      } else {
        // Carga diferida: la librería de Excel solo se descarga si se usa.
        const { default: writeXlsxFile } = await import('write-excel-file/browser');
        const blob = await writeXlsxFile(toMatrix(exportTable), { sheet: 'CatalogFix' }).toBlob();
        downloadBlob(blob, fileName);
      }
      setLastExport({ file: fileName });
      showToast(fmt(t.app.exportPanel.done, { file: fileName }));
    } catch {
      showToast(t.app.upload.errors.unknown);
    } finally {
      setExporting(false);
    }
  }, [source, exporting, format, limits.xlsxExport, platform, fmt, t, showToast]);

  /* ----------------------------------- Planes ----------------------------------- */

  // Si el usuario mejora de plan mientras había un archivo pendiente por el
  // límite de filas, se carga automáticamente en cuanto el nuevo plan lo admite.
  useEffect(() => {
    if (pending && pending.table.rows.length <= limits.maxRows) {
      commitSource(pending);
    }
  }, [pending, limits.maxRows, commitSource]);

  const handleUpgradeFromPending = useCallback(() => {
    if (!pending) return;
    const target: PaidPlanId = pending.table.rows.length > PLANS.pro.maxRows ? 'business' : 'pro';
    setModal(null);
    openCheckout(target, 'monthly');
  }, [pending, openCheckout]);

  const handleOpenUpgrade = useCallback(
    (target: PaidPlanId) => {
      setModal(null);
      openCheckout(target, 'monthly');
    },
    [openCheckout],
  );

  const handleDeactivateDemo = useCallback(() => {
    deactivatePlan();
  }, [deactivatePlan]);

  const handleContinueFree = useCallback(() => {
    if (!pending) return;
    const truncated: CatalogTable = { ...pending.table, rows: pending.table.rows.slice(0, limits.maxRows) };
    acceptTable(truncated, pending.fileName, pending.isSample, true);
    showToast(fmt(t.app.toast.trimmed, { count: truncated.rows.length }));
  }, [pending, limits.maxRows, acceptTable, showToast, fmt, t]);

  /* --------------------------------- Render --------------------------------- */

  const planName = t.planNames[plan];
  const isDemoPlan = entitlement?.source === 'demo';
  const expiresLabel = formatPlanDate(entitlement?.expiresAt, locale);
  const manualCount = useMemo(
    () => (analysis ? analysis.issues.filter((issue) => issue.row !== undefined && !issue.fixable).length : 0),
    [analysis],
  );

  return (
    <div className="min-h-screen bg-gradient-to-b from-ink-50/80 via-white to-ink-50/60">
      {/* Cabecera de la aplicación */}
      <header className="sticky top-0 z-30 border-b border-ink-900/5 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Logo />
            <span className="hidden h-6 w-px bg-ink-200 lg:block" aria-hidden="true" />
            <span className="hidden truncate text-sm font-medium text-ink-500 lg:block">{t.app.title}</span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <LanguageSwitcher />
            <div className="hidden items-center gap-2 sm:flex">
              {plan === 'free' ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-ink-50 px-3 py-1.5 text-xs font-semibold text-ink-600 ring-1 ring-inset ring-ink-200">
                  <Gem className="h-3.5 w-3.5" aria-hidden="true" />
                  {fmt(t.app.planLabel, { plan: planName })}
                </span>
              ) : (
                <span
                  title={
                    expiresLabel ? fmt(t.app.activeTitle, { plan: planName, date: expiresLabel }) : undefined
                  }
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-inset',
                    isDemoPlan
                      ? 'bg-brand-50 text-brand-700 ring-brand-200'
                      : 'bg-emerald-50 text-emerald-700 ring-emerald-200',
                  )}
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  {isDemoPlan
                    ? fmt(t.app.demoBadge, { plan: planName })
                    : expiresLabel
                      ? `${planName} · ${fmt(t.app.activeBadgeDate, { date: expiresLabel })}`
                      : planName}
                </span>
              )}
              {plan === 'free' ? (
                <button
                  type="button"
                  onClick={() => openCheckout('pro', 'monthly')}
                  className="rounded-full bg-ink-950 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-brand-700"
                >
                  {t.app.upgrade}
                </button>
              ) : isDemoPlan ? (
                <button
                  type="button"
                  onClick={handleDeactivateDemo}
                  className="rounded-full border border-ink-200 bg-white px-3 py-1.5 text-xs font-semibold text-ink-600 transition-colors hover:border-ink-300 hover:text-ink-950"
                >
                  {t.app.checkout.demoDeactivate}
                </button>
              ) : plan === 'pro' ? (
                <button
                  type="button"
                  onClick={() => openCheckout('business', 'monthly')}
                  className="rounded-full bg-ink-950 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-brand-700"
                >
                  {t.app.upgrade}
                </button>
              ) : null}
            </div>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-ink-200 bg-white px-3 py-1.5 text-xs font-semibold text-ink-600 transition-colors hover:border-ink-300 hover:text-ink-950"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden md:inline">{t.app.back}</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pb-24 pt-8 sm:px-6 lg:px-8">
        {!source || !analysis ? (
          <UploadPanel
            busy={busy}
            error={uploadError}
            planName={planName}
            maxRows={limits.maxRows}
            onFile={handleFile}
            onSample={handleSample}
            onDownloadSample={handleDownloadSample}
            onDismissError={() => setUploadError(null)}
          />
        ) : (
          <div className="animate-fade-in">
            {/* Archivo analizado */}
            <div className="flex flex-col gap-3 rounded-2xl border border-ink-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-100">
                  <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p
                      className="truncate font-display text-base font-bold tracking-tight text-ink-950"
                      title={source.fileName}
                    >
                      {source.fileName}
                    </p>
                    {source.isSample && (
                      <span className="shrink-0 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700 ring-1 ring-inset ring-brand-100">
                        {t.app.sampleBadge}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-ink-500">
                    {fmt(t.app.exportPanel.rowsInfo, {
                      products: source.table.rows.length,
                      columns: source.table.headers.length,
                    })}
                    <span className="mx-1.5 text-ink-300">·</span>
                    {fmt(t.app.upload.limit, { plan: planName, max: limits.maxRows })}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-ink-200 bg-white px-4 py-2.5 text-sm font-semibold text-ink-700 transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                {t.app.analyzeOther}
              </button>
            </div>

            {/* Resumen */}
            <div className="mt-4">
              <SummaryCards table={source.table} analysis={analysis} />
            </div>

            <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_380px]">
              {/* Panel principal: pestañas */}
              <div className="min-w-0 rounded-2xl border border-ink-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-100 pb-4">
                  <div className="flex items-center gap-1.5" role="tablist" aria-label={t.app.title}>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={tab === 'issues'}
                      onClick={() => setTab('issues')}
                      className={cn(
                        'inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors',
                        tab === 'issues' ? 'bg-ink-950 text-white' : 'text-ink-600 hover:bg-ink-100 hover:text-ink-950',
                      )}
                    >
                      <ListChecks className="h-4 w-4" aria-hidden="true" />
                      {t.app.tabs.issues}
                      <span
                        className={cn(
                          'rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums',
                          tab === 'issues' ? 'bg-white/15 text-white' : 'bg-ink-100 text-ink-600',
                        )}
                      >
                        {analysis.errors + analysis.warnings}
                      </span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={tab === 'preview'}
                      onClick={() => setTab('preview')}
                      className={cn(
                        'inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors',
                        tab === 'preview' ? 'bg-ink-950 text-white' : 'text-ink-600 hover:bg-ink-100 hover:text-ink-950',
                      )}
                    >
                      <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
                      {t.app.tabs.preview}
                      <span
                        className={cn(
                          'rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums',
                          tab === 'preview' ? 'bg-white/15 text-white' : 'bg-ink-100 text-ink-600',
                        )}
                      >
                        {source.table.rows.length}
                      </span>
                    </button>
                  </div>
                  <p className="hidden max-w-[260px] truncate text-xs text-ink-500 xl:block">
                    {tab === 'issues' ? t.app.issuesPanel.subtitle : t.app.preview.title}
                  </p>
                </div>

                <div className="mt-4" role="tabpanel">
                  {tab === 'issues' ? (
                    <IssuesPanel
                      issues={analysis.issues}
                      canUseAdvanced={limits.advancedFixes}
                      describe={describeIssue}
                      onFix={handleFixIssue}
                      onEditCell={handleEditFromIssue}
                    />
                  ) : (
                    <PreviewTable
                      table={source.table}
                      analysis={analysis}
                      describe={describeIssue}
                      onEdit={handleEditCell}
                      editRequest={editRequest}
                      resetToken={tableVersion}
                    />
                  )}
                </div>
              </div>

              {/* Panel lateral: correcciones y exportación */}
              <aside className="min-w-0 space-y-5">
                <FixesPanel
                  basicFixable={analysis.basicFixable}
                  advancedFixable={analysis.advancedFixable}
                  manualCount={manualCount}
                  canUseAdvanced={limits.advancedFixes}
                  hasHistory={history.length > 0}
                  onApplyBasic={handleApplyBasic}
                  onApplyAdvanced={handleApplyAdvanced}
                  onUnlockPro={() => setModal({ type: 'advanced' })}
                  onUndo={handleUndo}
                />
                <ExportPanel
                  table={source.table}
                  errors={analysis.errors}
                  warnings={analysis.warnings}
                  canUseXlsx={limits.xlsxExport}
                  platform={platform}
                  format={format}
                  exporting={exporting}
                  lastExport={lastExport}
                  onPlatformChange={setPlatform}
                  onFormatChange={setFormat}
                  onDownload={handleDownload}
                />
              </aside>
            </div>
          </div>
        )}
      </main>

      {/* Aviso flotante */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 z-[60] flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 rounded-full bg-ink-950 px-4 py-2.5 text-sm font-medium text-white shadow-lift animate-fade-up"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
          <span className="truncate">{toast.message}</span>
        </div>
      )}

      {/* Modal: límite de filas del plan */}
      <Modal
        open={modal?.type === 'limit' && pending !== null}
        onClose={() => {
          setModal(null);
          setPending(null);
        }}
        title={fmt(t.app.planModal.limitTitle, { plan: planName })}
      >
        <div className="flex items-start gap-3">
          <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-inset ring-amber-100">
            <AlertCircle className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="text-sm leading-relaxed text-ink-600">
            {fmt(t.app.planModal.limitBody, {
              rows: pending?.table.rows.length ?? 0,
              max: limits.maxRows,
              nextPlan:
                pending && pending.table.rows.length > PLANS.pro.maxRows
                  ? t.planNames.business
                  : t.planNames.pro,
              nextMax:
                pending && pending.table.rows.length > PLANS.pro.maxRows
                  ? PLANS.business.maxRows
                  : PLANS.pro.maxRows,
              plan: planName,
            })}
          </p>
        </div>
        <div className="mt-5 space-y-2.5">
          <button
            type="button"
            onClick={handleUpgradeFromPending}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white shadow-glow transition-all hover:-translate-y-0.5 hover:bg-brand-700"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {fmt(t.app.planModal.upgradeTo, {
              plan:
                pending && pending.table.rows.length > PLANS.pro.maxRows
                  ? t.planNames.business
                  : t.planNames.pro,
            })}
          </button>
          <button
            type="button"
            onClick={handleContinueFree}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-ink-200 bg-white px-5 py-3 text-sm font-semibold text-ink-800 transition-colors hover:border-brand-300 hover:bg-brand-50"
          >
            {fmt(t.app.planModal.continueFree, { max: limits.maxRows })}
          </button>
        </div>
      </Modal>

      {/* Modales de funciones Pro */}
      <UpgradeModal
        open={modal?.type === 'advanced'}
        title={t.app.planModal.featureTitle}
        body={fmt(t.app.planModal.featureBody, { proMax: PLANS.pro.maxRows })}
        ctaLabel={fmt(t.app.planModal.upgradeTo, { plan: t.planNames.pro })}
        note={t.app.checkout.note}
        onClose={() => setModal(null)}
        onUpgrade={() => handleOpenUpgrade('pro')}
      />
      <UpgradeModal
        open={modal?.type === 'xlsx'}
        title={t.app.planModal.xlsxTitle}
        body={t.app.planModal.xlsxBody}
        ctaLabel={fmt(t.app.planModal.upgradeTo, { plan: t.planNames.pro })}
        note={t.app.checkout.note}
        onClose={() => setModal(null)}
        onUpgrade={() => handleOpenUpgrade('pro')}
      />

      {/* Indicador de análisis en curso (accesible) */}
      {busy && (
        <div className="fixed inset-x-0 top-16 z-20 flex justify-center px-4" aria-live="polite">
          <span className="inline-flex items-center gap-2 rounded-full bg-ink-950 px-4 py-2 text-xs font-semibold text-white shadow-lift">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            {t.app.upload.analyzing}
          </span>
        </div>
      )}
    </div>
  );
}
