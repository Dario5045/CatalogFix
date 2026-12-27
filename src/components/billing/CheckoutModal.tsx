'use client';

import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useI18n } from '@/i18n/provider';
import { Modal } from '@/components/ui/Modal';
import { planPrice } from '@/lib/plans';
import type { PaidPlanId } from '@/lib/plans';
import type { BillingConfig, CheckoutState } from '@/lib/qvapay/types';
import { formatPlanDate } from '@/lib/format';

const PRIMARY_BUTTON =
  'inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white shadow-glow transition-all hover:-translate-y-0.5 hover:bg-brand-700 disabled:pointer-events-none disabled:opacity-70';
const SECONDARY_BUTTON =
  'inline-flex w-full items-center justify-center gap-2 rounded-xl border border-ink-200 bg-white px-5 py-3 text-sm font-semibold text-ink-800 transition-colors hover:border-brand-300 hover:bg-brand-50';

interface CheckoutModalProps {
  open: boolean;
  checkout: CheckoutState | null;
  billing: BillingConfig;
  billingLoaded: boolean;
  hasPaidEntitlement: boolean;
  onClose: () => void;
  onRetry: () => void;
  onCheckNow: () => void;
  onActivateDemo: (plan: PaidPlanId) => void;
}

/**
 * Modal único de mejora de plan: creación de la factura QvaPay, espera del
 * pago, confirmación, errores y alternativa demo cuando no hay credenciales.
 */
export function CheckoutModal({
  open,
  checkout,
  billing,
  billingLoaded,
  hasPaidEntitlement,
  onClose,
  onRetry,
  onCheckNow,
  onActivateDemo,
}: CheckoutModalProps) {
  const { t, fmt, locale } = useI18n();

  if (!checkout) return null;

  const planName = t.planNames[checkout.plan];
  const isPaid = checkout.step === 'paid';
  const price = planPrice(checkout.plan, checkout.billing);
  const term = checkout.billing === 'yearly' ? t.app.checkout.termYearly : t.app.checkout.termMonthly;
  const periodLabel = checkout.billing === 'yearly' ? t.app.checkout.yearly : t.app.checkout.monthly;
  const title = isPaid ? t.app.checkout.paidTitle : fmt(t.app.checkout.title, { plan: planName });
  const demoAvailable = billing.demoEnabled && !hasPaidEntitlement;
  const showDemoBlock = demoAvailable && checkout.step !== 'paid';

  const expiresTime =
    checkout.expiresAt && Number.isFinite(Date.parse(checkout.expiresAt))
      ? new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'es-ES', {
          hour: '2-digit',
          minute: '2-digit',
        }).format(new Date(checkout.expiresAt))
      : '';

  const footerButton = (() => {
    switch (checkout.step) {
      case 'creating':
      case 'awaiting_payment':
      case 'unavailable':
        return null;
      case 'paid':
        return (
          <button type="button" onClick={onClose} className={PRIMARY_BUTTON}>
            {t.app.checkout.paidContinue}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        );
      case 'cancelled':
      case 'expired':
        return (
          <button type="button" onClick={onRetry} className={PRIMARY_BUTTON}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {t.app.checkout.newPayment}
          </button>
        );
      case 'error':
        return (
          <button type="button" onClick={onRetry} className={PRIMARY_BUTTON}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {t.app.checkout.retry}
          </button>
        );
      default:
        return null;
    }
  })();

  return (
    <Modal open={open} onClose={onClose} title={title}>
      {/* Resumen del plan (salvo en la confirmación) */}
      {!isPaid && (
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-ink-200 bg-ink-50/70 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-bold text-ink-950">CatalogFix {planName}</p>
            <p className="mt-0.5 text-xs text-ink-500">
              {periodLabel} · {term}
            </p>
          </div>
          <p className="shrink-0 text-right font-display text-2xl font-extrabold tracking-tight text-ink-950">
            ${price}
            <span className="block text-[11px] font-semibold uppercase tracking-wide text-ink-500">USD</span>
          </p>
        </div>
      )}

      {/* Contenido según el estado del checkout */}
      <div className="mt-4">
        {checkout.step === 'creating' || (!billingLoaded && checkout.step === 'unavailable') ? (
          <div className="flex flex-col items-center rounded-2xl bg-ink-50/70 px-4 py-8 text-center" aria-live="polite">
            <Loader2 className="h-6 w-6 animate-spin text-brand-600" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-ink-700">{t.app.checkout.creating}</p>
          </div>
        ) : null}

        {checkout.step === 'awaiting_payment' ? (
          <div className="space-y-3">
            {checkout.payUrl ? (
              <a
                href={checkout.payUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onCheckNow}
                className={PRIMARY_BUTTON}
              >
                {t.app.checkout.payWithQvapay}
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            ) : null}

            <div
              role="status"
              aria-live="polite"
              className="flex items-start gap-3 rounded-2xl border border-brand-100 bg-brand-50/60 px-4 py-3"
            >
              <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-brand-600" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink-900">{t.app.checkout.awaiting}</p>
                <p className="mt-1 text-xs leading-relaxed text-ink-600">{t.app.checkout.payHint}</p>
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={onCheckNow}
                className="inline-flex items-center justify-center gap-1.5 self-start rounded-full border border-ink-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-ink-700 transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                {t.app.checkout.checkNow}
              </button>
              {expiresTime ? (
                <p className="inline-flex items-center gap-1.5 text-[11px] text-ink-500">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {fmt(t.app.checkout.invoiceExpires, { time: expiresTime })}
                </p>
              ) : null}
            </div>

            <p className="text-center text-[11px] leading-relaxed text-ink-500">{t.app.checkout.canCloseHint}</p>
          </div>
        ) : null}

        {checkout.step === 'paid' ? (
          <div className="flex flex-col items-center rounded-2xl border border-emerald-100 bg-emerald-50/70 px-5 py-7 text-center" aria-live="polite">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
            </span>
            <p className="mt-4 text-sm leading-relaxed text-ink-700">
              {fmt(t.app.checkout.paidBody, {
                plan: planName,
                date: formatPlanDate(checkout.entitlement?.expiresAt, locale),
              })}
            </p>
          </div>
        ) : null}

        {checkout.step === 'cancelled' ? (
          <div className="flex flex-col items-center rounded-2xl border border-ink-200 bg-ink-50/70 px-5 py-6 text-center" aria-live="polite">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white text-ink-500 ring-1 ring-ink-200">
              <XCircle className="h-6 w-6" aria-hidden="true" />
            </span>
            <p className="mt-3 text-sm font-semibold text-ink-900">{t.app.checkout.cancelledTitle}</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-600">{t.app.checkout.cancelledBody}</p>
          </div>
        ) : null}

        {checkout.step === 'expired' ? (
          <div className="flex flex-col items-center rounded-2xl border border-amber-100 bg-amber-50/70 px-5 py-6 text-center" aria-live="polite">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white text-amber-600 ring-1 ring-amber-100">
              <Clock className="h-6 w-6" aria-hidden="true" />
            </span>
            <p className="mt-3 text-sm font-semibold text-ink-900">{t.app.checkout.expiredTitle}</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-600">{t.app.checkout.expiredBody}</p>
          </div>
        ) : null}

        {checkout.step === 'error' ? (
          <div className="flex flex-col items-center rounded-2xl border border-rose-100 bg-rose-50/70 px-5 py-6 text-center" aria-live="polite">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white text-rose-600 ring-1 ring-rose-100">
              <AlertTriangle className="h-6 w-6" aria-hidden="true" />
            </span>
            <p className="mt-3 text-sm font-semibold text-ink-900">{t.app.checkout.errorTitle}</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-600">
              {checkout.error === 'rate_limited'
                ? t.app.checkout.errorRateLimited
                : t.app.checkout.errorGeneric}
            </p>
          </div>
        ) : null}

        {checkout.step === 'unavailable' && billingLoaded && !demoAvailable ? (
          <div className="flex flex-col items-center rounded-2xl border border-ink-200 bg-ink-50/70 px-5 py-6 text-center" aria-live="polite">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white text-ink-500 ring-1 ring-ink-200">
              <AlertTriangle className="h-6 w-6" aria-hidden="true" />
            </span>
            <p className="mt-3 text-sm font-semibold text-ink-900">{t.app.checkout.unavailableTitle}</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-600">{t.app.checkout.unavailableBody}</p>
          </div>
        ) : null}
      </div>

      {/* Alternativa demo: solo si el servidor la permite y no hay pago real */}
      {showDemoBlock ? (
        <div className="mt-4 rounded-2xl border border-brand-100 bg-gradient-to-br from-brand-50/80 to-violet-50/70 p-4">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-brand-600 shadow-sm ring-1 ring-brand-100">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-semibold text-ink-900">{t.app.checkout.demoTitle}</p>
              <p className="mt-1 text-xs leading-relaxed text-ink-600">
                {fmt(t.app.checkout.demoBody, { plan: planName })}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onActivateDemo(checkout.plan)}
            className={`${PRIMARY_BUTTON} mt-4`}
          >
            {fmt(t.app.checkout.demoActivate, { plan: planName })}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <p className="mt-2 text-center text-[11px] text-ink-500">{t.app.checkout.demoNote}</p>
        </div>
      ) : null}

      {/* Nota de confianza y acciones inferiores */}
      {!isPaid && checkout.step !== 'unavailable' ? (
        <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-[11px] text-ink-500">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
          {t.app.checkout.note}
        </p>
      ) : null}

      {footerButton ? <div className="mt-4">{footerButton}</div> : null}

      {!isPaid ? (
        <div className="mt-3 flex justify-center">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-1.5 text-xs font-semibold text-ink-500 transition-colors hover:bg-ink-100 hover:text-ink-800"
          >
            {t.app.planModal.cancel}
          </button>
        </div>
      ) : null}
    </Modal>
  );
}
