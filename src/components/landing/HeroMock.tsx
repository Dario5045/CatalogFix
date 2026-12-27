'use client';

import { AlertCircle, AlertTriangle, ArrowRight, CheckCircle2, FileSpreadsheet, Sparkles } from 'lucide-react';
import { useI18n } from '@/i18n/provider';

/**
 * Maqueta visual del analizador para el hero: muestra un archivo con errores
 * típicos y cómo quedan resueltos. Es puramente decorativa.
 */
export function HeroMock() {
  const { t } = useI18n();
  const m = t.mock;

  return (
    <div className="relative mx-auto w-full max-w-xl lg:max-w-none">
      {/* Halo decorativo */}
      <div
        aria-hidden="true"
        className="absolute -inset-8 -z-10 rounded-[3rem] bg-gradient-to-br from-brand-200/70 via-violet-200/50 to-sky-100/60 blur-3xl"
      />

      {/* Insignias flotantes */}
      <div className="absolute -left-3 top-28 z-10 hidden animate-float items-center gap-2 rounded-2xl border border-ink-200/70 bg-white/95 px-3.5 py-2.5 text-xs font-semibold text-ink-800 shadow-lift backdrop-blur sm:flex lg:-left-10">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
        </span>
        <span>
          19,99 <span className="text-ink-400">→</span> <span className="text-emerald-600">19.99</span>
        </span>
      </div>
      <div className="absolute -bottom-6 -right-2 z-10 hidden animate-float items-center gap-2 rounded-2xl border border-ink-200/70 bg-white/95 px-3.5 py-2.5 text-xs font-semibold text-ink-800 shadow-lift backdrop-blur [animation-delay:1.8s] sm:flex lg:-right-8">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-red-100 text-red-600">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
        </span>
        <span>
          SKU ×2 <span className="text-ink-400">→</span> <span className="text-emerald-600">1</span>
        </span>
      </div>

      {/* Ventana del analizador */}
      <div className="overflow-hidden rounded-2xl border border-ink-200/80 bg-white shadow-lift">
        {/* Cabecera del archivo */}
        <div className="flex items-center gap-3 border-b border-ink-100 px-4 py-3.5">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
          </div>
          <div className="ml-1 flex min-w-0 flex-1 items-center gap-2.5 rounded-xl bg-ink-50 px-3 py-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-xs font-semibold text-ink-800">{m.fileName}</p>
              <p className="truncate text-[11px] text-ink-400">{m.fileMeta}</p>
            </div>
          </div>
        </div>

        {/* Chips de resumen */}
        <div className="flex flex-wrap items-center gap-2 border-b border-ink-100 px-4 py-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-600 ring-1 ring-inset ring-red-100">
            <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
            {m.chipErrors}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-100">
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            {m.chipWarnings}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-100">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            {m.chipFixed}
          </span>
        </div>

        {/* Tabla */}
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full min-w-[460px] border-collapse text-left text-xs">
            <thead>
              <tr className="bg-ink-50/70 text-[10px] font-semibold uppercase tracking-wider text-ink-400">
                <th scope="col" className="px-4 py-2.5 font-semibold">
                  {m.colSku}
                </th>
                <th scope="col" className="px-3 py-2.5 font-semibold">
                  {m.colProduct}
                </th>
                <th scope="col" className="px-3 py-2.5 font-semibold">
                  {m.colPrice}
                </th>
                <th scope="col" className="px-4 py-2.5 text-right font-semibold">
                  {m.colStock}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {/* Fila con formato de precio corregido */}
              <tr>
                <td className="px-4 py-3 font-mono text-[11px] font-medium text-ink-700">CAM-001</td>
                <td className="px-3 py-3 font-medium text-ink-800">Camiseta básica</td>
                <td className="px-3 py-3">
                  <div className="flex items-center gap-1.5 whitespace-nowrap">
                    <span className="text-red-500 line-through decoration-red-300">19,99</span>
                    <ArrowRight className="h-3 w-3 text-ink-300" aria-hidden="true" />
                    <span className="font-semibold text-emerald-600">19.99</span>
                  </div>
                  <p className="mt-0.5 text-[10px] text-ink-400">{m.notePriceFormat}</p>
                </td>
                <td className="px-4 py-3 text-right font-medium text-ink-700">120</td>
              </tr>

              {/* Fila duplicada */}
              <tr className="bg-red-50/50">
                <td className="px-4 py-3 align-top">
                  <span className="inline-flex items-center gap-1 rounded-md bg-red-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-red-700">
                    CAM-001
                    <span aria-hidden="true">×2</span>
                  </span>
                </td>
                <td className="px-3 py-3 align-top">
                  <p className="font-medium text-ink-400 line-through">Camiseta básica</p>
                  <p className="mt-0.5 text-[10px] font-medium text-red-600">{m.noteDuplicate}</p>
                </td>
                <td className="px-3 py-3 align-top text-ink-400 line-through">19.99</td>
                <td className="px-4 py-3 text-right align-top text-ink-400 line-through">120</td>
              </tr>

              {/* Fila con redondeo e inventario no entero */}
              <tr>
                <td className="px-4 py-3 align-top font-mono text-[11px] font-medium text-ink-700">PANT-001</td>
                <td className="px-3 py-3 align-top font-medium text-ink-800">Pantalón chino</td>
                <td className="px-3 py-3 align-top">
                  <div className="flex items-center gap-1.5 whitespace-nowrap">
                    <span className="text-red-500 line-through decoration-red-300">$ 39.999</span>
                    <ArrowRight className="h-3 w-3 text-ink-300" aria-hidden="true" />
                    <span className="font-semibold text-emerald-600">40.00</span>
                  </div>
                  <p className="mt-0.5 text-[10px] text-ink-400">{m.notePriceRound}</p>
                </td>
                <td className="px-4 py-3 text-right align-top">
                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 font-semibold text-amber-700 ring-1 ring-inset ring-amber-200">
                    <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                    15.5
                  </span>
                  <p className="mt-0.5 text-[10px] text-amber-600">{m.noteStock}</p>
                </td>
              </tr>

              {/* Fila correcta */}
              <tr>
                <td className="px-4 py-3 font-mono text-[11px] font-medium text-ink-700">PANT-002</td>
                <td className="px-3 py-3 font-medium text-ink-800">Pantalón jogger</td>
                <td className="px-3 py-3 font-medium text-ink-800">34.50</td>
                <td className="px-4 py-3 text-right font-medium text-ink-700">60</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Pie de la maqueta */}
        <div className="flex items-center justify-between gap-3 border-t border-ink-100 bg-ink-50/60 px-4 py-3">
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-ink-600">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
            {m.footerBefore}
          </p>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-ink-950 px-3 py-1.5 text-[11px] font-semibold text-white">
            <Sparkles className="h-3.5 w-3.5 text-brand-300" aria-hidden="true" />
            {m.footerAfter}
          </span>
        </div>
      </div>
    </div>
  );
}
