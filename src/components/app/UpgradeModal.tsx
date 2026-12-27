'use client';

import { ArrowRight, Lock } from 'lucide-react';
import { useI18n } from '@/i18n/provider';
import { Modal } from '@/components/ui/Modal';

/**
 * Modal para funciones bloqueadas (correcciones avanzadas, exportación XLSX).
 * El CTA abre el checkout de QvaPay del plan recomendado.
 */
export function UpgradeModal({
  open,
  title,
  body,
  ctaLabel,
  note,
  onClose,
  onUpgrade,
}: {
  open: boolean;
  title: string;
  body: string;
  ctaLabel: string;
  note: string;
  onClose: () => void;
  onUpgrade: () => void;
}) {
  const { t } = useI18n();

  return (
    <Modal open={open} onClose={onClose} title={title}>
      <div className="flex items-start gap-3">
        <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-inset ring-brand-100">
          <Lock className="h-5 w-5" aria-hidden="true" />
        </span>
        <p className="text-sm leading-relaxed text-ink-600">{body}</p>
      </div>

      <div className="mt-5 rounded-2xl border border-brand-100 bg-gradient-to-br from-brand-50/80 to-violet-50/70 p-4">
        <button
          type="button"
          onClick={onUpgrade}
          className="group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white shadow-glow transition-all hover:-translate-y-0.5 hover:bg-brand-700"
        >
          {ctaLabel}
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </button>
        <p className="mt-2 text-center text-[11px] text-ink-500">{note}</p>
      </div>

      <div className="mt-5 flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl px-4 py-2.5 text-sm font-semibold text-ink-600 transition-colors hover:bg-ink-100 hover:text-ink-900"
        >
          {t.app.planModal.cancel}
        </button>
      </div>
    </Modal>
  );
}
