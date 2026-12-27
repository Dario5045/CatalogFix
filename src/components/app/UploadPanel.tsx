'use client';

import { useRef, useState } from 'react';
import type { DragEvent } from 'react';
import { AlertCircle, Download, FileUp, Loader2, ShieldCheck, Sparkles, X } from 'lucide-react';
import { useI18n } from '@/i18n/provider';
import { ACCEPTED_EXTENSIONS } from '@/lib/analysis/parse-file';
import { cn } from '@/lib/cn';

export interface UploadErrorInfo {
  code: string;
  params?: Record<string, string | number>;
}

interface UploadPanelProps {
  busy: boolean;
  error: UploadErrorInfo | null;
  planName: string;
  maxRows: number;
  onFile: (file: File) => void;
  onSample: () => void;
  onDownloadSample: () => void;
  onDismissError: () => void;
}

/** Pantalla inicial del analizador: zona de carga, ejemplo y avisos. */
export function UploadPanel({
  busy,
  error,
  planName,
  maxRows,
  onFile,
  onSample,
  onDownloadSample,
  onDismissError,
}: UploadPanelProps) {
  const { t, fmt } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const errorTable = t.app.upload.errors as Record<string, string>;
  const errorMessage = error ? fmt(errorTable[error.code] ?? t.app.upload.errors.unknown, error.params) : null;

  const openPicker = () => {
    if (!busy) inputRef.current?.click();
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    if (busy) return;
    const file = event.dataTransfer.files?.[0];
    if (file) onFile(file);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!busy) setDragging(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    setDragging(false);
  };

  return (
    <div className="mx-auto max-w-3xl animate-fade-up">
      <div className="text-center">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink-950 sm:text-4xl">
          {t.app.upload.title}
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-ink-600">{t.app.upload.subtitle}</p>
      </div>

      {/* Zona de arrastrar y soltar */}
      <div
        role="button"
        tabIndex={0}
        aria-label={t.app.upload.browse}
        aria-busy={busy}
        onClick={openPicker}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openPicker();
          }
        }}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        className={cn(
          'mt-8 flex cursor-pointer flex-col items-center rounded-3xl border-2 border-dashed bg-white px-6 py-12 text-center transition-all duration-200 sm:py-14',
          dragging
            ? 'scale-[1.01] border-brand-500 bg-brand-50/70 shadow-glow'
            : 'border-ink-300 hover:border-brand-400 hover:bg-brand-50/30',
          busy && 'pointer-events-none opacity-80',
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept={`${ACCEPTED_EXTENSIONS},text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`}
          className="sr-only"
          tabIndex={-1}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) onFile(file);
          }}
        />

        <span
          className={cn(
            'inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-violet-600 text-white shadow-glow transition-transform duration-200',
            dragging ? 'scale-110' : 'animate-float',
          )}
        >
          {busy ? (
            <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" />
          ) : (
            <FileUp className="h-7 w-7" aria-hidden="true" />
          )}
        </span>

        <p className="mt-5 font-display text-lg font-bold tracking-tight text-ink-950 sm:text-xl">
          {busy ? t.app.upload.analyzing : dragging ? t.app.upload.dropActive : t.app.upload.dropTitle}
        </p>
        <p className="mt-2 text-sm text-ink-500">{t.app.upload.formats}</p>

        <span className="mt-6 inline-flex items-center gap-2 rounded-xl bg-ink-950 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700">
          <FileUp className="h-4 w-4" aria-hidden="true" />
          {t.app.upload.browse}
        </span>

        <p className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-ink-500">
          <ShieldCheck className="h-4 w-4 text-emerald-500" aria-hidden="true" />
          {fmt(t.app.upload.limit, { plan: planName, max: maxRows })}
        </p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mt-4 flex items-start justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <span className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="leading-relaxed">{errorMessage}</span>
          </span>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onDismissError();
            }}
            className="rounded-md p-1 text-red-500 transition-colors hover:bg-red-100 hover:text-red-700"
            aria-label={t.app.planModal.close}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      <p className="mx-auto mt-5 flex max-w-xl items-start justify-center gap-2 text-center text-xs leading-relaxed text-ink-500">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
        {t.app.upload.privacy}
      </p>

      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={onSample}
          disabled={busy}
          className="group flex items-start gap-3 rounded-2xl border border-ink-200 bg-white p-4 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-soft disabled:pointer-events-none disabled:opacity-60"
        >
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-inset ring-brand-100 transition-colors group-hover:bg-brand-600 group-hover:text-white">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </span>
          <span>
            <span className="block text-sm font-semibold text-ink-950">{t.app.upload.sample}</span>
            <span className="mt-0.5 block text-xs leading-relaxed text-ink-500">{t.app.upload.sampleHint}</span>
          </span>
        </button>

        <button
          type="button"
          onClick={onDownloadSample}
          disabled={busy}
          className="group flex items-start gap-3 rounded-2xl border border-ink-200 bg-white p-4 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-soft disabled:pointer-events-none disabled:opacity-60"
        >
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-inset ring-emerald-100 transition-colors group-hover:bg-emerald-600 group-hover:text-white">
            <Download className="h-5 w-5" aria-hidden="true" />
          </span>
          <span>
            <span className="block text-sm font-semibold text-ink-950">{t.app.upload.downloadSample}</span>
            <span className="mt-0.5 block text-xs leading-relaxed text-ink-500">CSV · 14 productos</span>
          </span>
        </button>
      </div>
    </div>
  );
}
