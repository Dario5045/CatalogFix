'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useI18n } from '@/i18n/provider';
import {
  DEMO_PLAN_STORAGE_KEY,
  DEMO_PRO_STORAGE_KEY,
  ENTITLEMENT_STORAGE_KEY,
  PENDING_CHECKOUT_STORAGE_KEY,
  PLANS,
} from '@/lib/plans';
import type { BillingPeriod, PaidPlanId, PlanId, PlanLimits } from '@/lib/plans';
import type {
  ActiveEntitlement,
  BillingConfig,
  CheckoutSession,
  CheckoutState,
  CheckoutStatusResult,
  Entitlement,
} from '@/lib/qvapay/types';
import { CheckoutModal } from '@/components/billing/CheckoutModal';
import { formatPlanDate } from '@/lib/format';

const POLL_INTERVAL_MS = 5000;
const JSON_HEADERS = { 'Content-Type': 'application/json' } as const;
const NO_BILLING: BillingConfig = { qvapayEnabled: false, demoEnabled: false };

interface PendingCheckout {
  checkoutToken: string;
  payUrl: string | null;
  amount: number;
  plan: PaidPlanId;
  billing: BillingPeriod;
  expiresAt: string;
  createdAt: string;
}

interface ApiResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
}

interface PlanContextValue {
  plan: PlanId;
  limits: PlanLimits;
  /** Plan de pago o demo activo; null si el usuario está en Gratis. */
  entitlement: ActiveEntitlement | null;
  /** false hasta que se ha consultado la configuración y verificado el entitlement. */
  hydrated: boolean;
  billing: BillingConfig;
  billingLoaded: boolean;
  checkout: CheckoutState | null;
  checkoutOpen: boolean;
  openCheckout: (plan: PaidPlanId, billing?: BillingPeriod) => void;
  closeCheckout: () => void;
  retryCheckout: () => void;
  checkCheckoutNow: () => void;
  activateDemoPlan: (plan: PaidPlanId) => void;
  deactivatePlan: () => void;
}

const PlanContext = createContext<PlanContextValue | null>(null);

function isPaidPlan(value: unknown): value is PaidPlanId {
  return value === 'pro' || value === 'business';
}

function isBillingPeriod(value: unknown): value is BillingPeriod {
  return value === 'monthly' || value === 'yearly';
}

function storageGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function storageSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* localStorage puede no estar disponible (modo privado estricto) */
  }
}

function storageRemove(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* ignorar */
  }
}

function demoEntitlement(plan: PaidPlanId): ActiveEntitlement {
  return { plan, billing: null, expiresAt: null, source: 'demo' };
}

function readPendingCheckout(): PendingCheckout | null {
  const raw = storageGet(PENDING_CHECKOUT_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<PendingCheckout> | null;
    const valid =
      parsed &&
      typeof parsed.checkoutToken === 'string' &&
      (parsed.payUrl === null || typeof parsed.payUrl === 'string') &&
      typeof parsed.amount === 'number' &&
      isPaidPlan(parsed.plan) &&
      isBillingPeriod(parsed.billing) &&
      typeof parsed.expiresAt === 'string' &&
      Number.isFinite(Date.parse(parsed.expiresAt)) &&
      Date.parse(parsed.expiresAt) > Date.now() &&
      typeof parsed.createdAt === 'string';
    if (!valid) {
      storageRemove(PENDING_CHECKOUT_STORAGE_KEY);
      return null;
    }
    return {
      checkoutToken: parsed.checkoutToken as string,
      payUrl: (parsed.payUrl as string | null) ?? null,
      amount: parsed.amount as number,
      plan: parsed.plan as PaidPlanId,
      billing: parsed.billing as BillingPeriod,
      expiresAt: parsed.expiresAt as string,
      createdAt: parsed.createdAt as string,
    };
  } catch {
    storageRemove(PENDING_CHECKOUT_STORAGE_KEY);
    return null;
  }
}

async function apiFetch<T>(url: string, init: RequestInit = {}, timeoutMs = 12_000): Promise<ApiResult<T>> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...init, cache: 'no-store', signal: controller.signal });
    let data: T | null = null;
    try {
      data = (await response.json()) as T;
    } catch {
      data = null;
    }
    return { ok: response.ok, status: response.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Gestiona el plan activo del usuario:
 * - Verifica contra el servidor el entitlement de QvaPay guardado en el navegador.
 * - Mantiene el checkout de QvaPay (crear factura, sondear el estado y activar).
 * - Cuando no hay credenciales de QvaPay, permite un modo demo local (si el
 *   servidor lo indica) para seguir probando la aplicación.
 */
export function PlanProvider({ children }: { children: ReactNode }) {
  const { t, fmt, locale } = useI18n();

  const [entitlement, setEntitlement] = useState<ActiveEntitlement | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const plan: PlanId = entitlement ? entitlement.plan : 'free';
  const [billing, setBilling] = useState<BillingConfig>(NO_BILLING);
  const [billingLoaded, setBillingLoaded] = useState(false);

  const [checkout, setCheckout] = useState<CheckoutState | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const [notice, setNotice] = useState<{ id: number; message: string } | null>(null);
  const noticeId = useRef(0);

  const checkoutRef = useRef<CheckoutState | null>(null);
  const checkoutOpenRef = useRef(false);
  const requestIdRef = useRef(0);
  const checkingRef = useRef(false);

  const showNotice = useCallback((message: string) => {
    noticeId.current += 1;
    setNotice({ id: noticeId.current, message });
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 3800);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    checkoutRef.current = checkout;
  }, [checkout]);

  useEffect(() => {
    checkoutOpenRef.current = checkoutOpen;
  }, [checkoutOpen]);

  /* ------------------------- Carga inicial del plan ------------------------- */

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const storedToken = storageGet(ENTITLEMENT_STORAGE_KEY);
      const configPromise = apiFetch<Partial<BillingConfig>>('/api/qvapay/config', { method: 'GET' });
      const verifyPromise = storedToken
        ? apiFetch<{ entitlement?: Entitlement }>('/api/qvapay/entitlement', {
            method: 'POST',
            headers: JSON_HEADERS,
            body: JSON.stringify({ token: storedToken }),
          })
        : Promise.resolve(null);

      const [configResult, verifyResult] = await Promise.all([configPromise, verifyPromise]);
      if (cancelled) return;

      let config: BillingConfig = NO_BILLING;
      const configData = configResult.data;
      if (
        configResult.ok &&
        configData &&
        typeof configData.qvapayEnabled === 'boolean' &&
        typeof configData.demoEnabled === 'boolean'
      ) {
        config = { qvapayEnabled: configData.qvapayEnabled, demoEnabled: configData.demoEnabled };
      }
      setBilling(config);
      setBillingLoaded(true);

      let real: ActiveEntitlement | null = null;
      if (storedToken && verifyResult) {
        const verified = verifyResult.data?.entitlement;
        if (
          verifyResult.ok &&
          verified &&
          isPaidPlan(verified.plan) &&
          isBillingPeriod(verified.billing) &&
          typeof verified.expiresAt === 'string' &&
          typeof verified.purchaseId === 'string' &&
          typeof verified.transactionUuid === 'string'
        ) {
          real = { ...verified, source: 'qvapay' };
        } else if (verifyResult.status === 400 || verifyResult.status === 401) {
          storageRemove(ENTITLEMENT_STORAGE_KEY);
        }
      }

      let demo: ActiveEntitlement | null = null;
      if (config.demoEnabled) {
        const storedDemo = storageGet(DEMO_PLAN_STORAGE_KEY);
        if (isPaidPlan(storedDemo)) {
          demo = demoEntitlement(storedDemo);
        } else if (storageGet(DEMO_PRO_STORAGE_KEY) === '1') {
          demo = demoEntitlement('pro');
          storageSet(DEMO_PLAN_STORAGE_KEY, 'pro');
          storageRemove(DEMO_PRO_STORAGE_KEY);
        }
      }

      setEntitlement(real ?? demo);

      if (config.qvapayEnabled) {
        const pending = readPendingCheckout();
        if (pending) setCheckout({ ...pending, step: 'awaiting_payment' });
      } else {
        storageRemove(PENDING_CHECKOUT_STORAGE_KEY);
      }

      setHydrated(true);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  /* ------------------------------- Checkout -------------------------------- */

  const createCheckout = useCallback(async (planId: PaidPlanId, billingPeriod: BillingPeriod) => {
    requestIdRef.current += 1;
    const requestId = requestIdRef.current;
    storageRemove(PENDING_CHECKOUT_STORAGE_KEY);
    setCheckout({ plan: planId, billing: billingPeriod, step: 'creating' });

    const result = await apiFetch<Partial<CheckoutSession> & { error?: string }>(
      '/api/qvapay/checkout',
      {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({ plan: planId, billing: billingPeriod }),
      },
      20_000,
    );
    if (requestId !== requestIdRef.current) return;

    const data = result.data;
    if (
      result.ok &&
      data &&
      typeof data.checkoutToken === 'string' &&
      typeof data.transactionUuid === 'string' &&
      typeof data.amount === 'number' &&
      typeof data.expiresAt === 'string'
    ) {
      const pending: PendingCheckout = {
        checkoutToken: data.checkoutToken,
        payUrl: typeof data.payUrl === 'string' ? data.payUrl : null,
        amount: data.amount,
        plan: planId,
        billing: billingPeriod,
        expiresAt: data.expiresAt,
        createdAt: new Date().toISOString(),
      };
      storageSet(PENDING_CHECKOUT_STORAGE_KEY, JSON.stringify(pending));
      setCheckout({ ...pending, step: 'awaiting_payment' });
      return;
    }

    if (data?.error === 'payments_not_configured') {
      setCheckout({ plan: planId, billing: billingPeriod, step: 'unavailable' });
      return;
    }
    setCheckout({
      plan: planId,
      billing: billingPeriod,
      step: 'error',
      error: data?.error === 'rate_limited' ? 'rate_limited' : 'error',
    });
  }, []);

  const refreshCheckout = useCallback(async () => {
    const current = checkoutRef.current;
    if (!current || current.step !== 'awaiting_payment' || !current.checkoutToken) return;
    if (checkingRef.current) return;
    checkingRef.current = true;
    const token = current.checkoutToken;

    try {
      const result = await apiFetch<Partial<CheckoutStatusResult> & { error?: string }>(
        '/api/qvapay/checkout/status',
        {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({ checkoutToken: token }),
        },
      );

      const latest = checkoutRef.current;
      if (!latest || latest.checkoutToken !== token || latest.step !== 'awaiting_payment') return;

      const data = result.data;

      if (
        result.ok &&
        data?.status === 'paid' &&
        typeof data.entitlementToken === 'string' &&
        data.entitlement &&
        isPaidPlan(data.entitlement.plan) &&
        typeof data.entitlement.expiresAt === 'string'
      ) {
        storageSet(ENTITLEMENT_STORAGE_KEY, data.entitlementToken);
        storageRemove(PENDING_CHECKOUT_STORAGE_KEY);
        const active: ActiveEntitlement = { ...data.entitlement, source: 'qvapay' };
        setEntitlement(active);

        if (checkoutOpenRef.current) {
          setCheckout({ ...latest, step: 'paid', entitlement: active });
        } else {
          setCheckout((prev) => (prev && prev.checkoutToken === token ? null : prev));
          showNotice(
            fmt(t.app.checkout.activatedToast, {
              plan: t.planNames[active.plan],
              date: formatPlanDate(active.expiresAt, locale),
            }),
          );
        }
        return;
      }

      if (result.ok && (data?.status === 'cancelled' || data?.status === 'expired')) {
        storageRemove(PENDING_CHECKOUT_STORAGE_KEY);
        if (checkoutOpenRef.current) {
          setCheckout({ ...latest, step: data.status === 'cancelled' ? 'cancelled' : 'expired' });
        } else {
          setCheckout((prev) => (prev && prev.checkoutToken === token ? null : prev));
        }
        return;
      }

      if (result.ok && data?.status === 'pending') {
        if (latest.expiresAt && Date.parse(latest.expiresAt) <= Date.now()) {
          storageRemove(PENDING_CHECKOUT_STORAGE_KEY);
          if (checkoutOpenRef.current) setCheckout({ ...latest, step: 'expired' });
          else setCheckout((prev) => (prev && prev.checkoutToken === token ? null : prev));
        }
        return;
      }

      // Errores no transitorios: el checkout ya no sirve o no se pudo verificar.
      if (result.status === 400 || result.status === 401 || result.status === 404 || result.status === 410) {
        storageRemove(PENDING_CHECKOUT_STORAGE_KEY);
        if (checkoutOpenRef.current) setCheckout({ ...latest, step: 'expired' });
        else setCheckout((prev) => (prev && prev.checkoutToken === token ? null : prev));
        return;
      }

      if (result.status === 409) {
        storageRemove(PENDING_CHECKOUT_STORAGE_KEY);
        if (checkoutOpenRef.current) setCheckout({ ...latest, step: 'error', error: 'error' });
        else {
          setCheckout((prev) => (prev && prev.checkoutToken === token ? null : prev));
          showNotice(t.app.checkout.errorTitle);
        }
      }
      // 429, 5xx o error de red: se reintenta en el siguiente ciclo.
    } finally {
      checkingRef.current = false;
    }
  }, [fmt, locale, showNotice, t]);

  // Sondeo del estado mientras haya una factura pendiente. Sigue activo si se
  // cierra el modal, para activar el plan en cuanto QvaPay confirme el pago.
  useEffect(() => {
    if (!checkout || checkout.step !== 'awaiting_payment' || !billing.qvapayEnabled) return;

    const tick = () => {
      void refreshCheckout();
    };
    tick();
    const timer = window.setInterval(tick, POLL_INTERVAL_MS);
    const onFocus = () => tick();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') tick();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [checkout?.step, checkout?.checkoutToken, billing.qvapayEnabled, refreshCheckout]);

  // Si el usuario abrió el checkout antes de que llegara la configuración.
  useEffect(() => {
    if (!billingLoaded) return;
    const current = checkoutRef.current;
    if (billing.qvapayEnabled && current && current.step === 'unavailable') {
      void createCheckout(current.plan, current.billing);
    }
  }, [billingLoaded, billing.qvapayEnabled, createCheckout]);

  const openCheckout = useCallback(
    (planId: PaidPlanId, billingPeriod: BillingPeriod = 'monthly') => {
      // No se vende un plan que ya está activo ni se baja de Business.
      if (plan === planId || plan === 'business') return;

      setNotice(null);
      checkoutOpenRef.current = true;
      setCheckoutOpen(true);

      const current = checkoutRef.current;
      if (
        current &&
        current.plan === planId &&
        current.billing === billingPeriod &&
        (current.step === 'creating' || current.step === 'awaiting_payment')
      ) {
        return; // Reabrir el modal del checkout en curso.
      }

      if (!billing.qvapayEnabled) {
        requestIdRef.current += 1;
        storageRemove(PENDING_CHECKOUT_STORAGE_KEY);
        setCheckout({ plan: planId, billing: billingPeriod, step: 'unavailable' });
        return;
      }

      const stored = readPendingCheckout();
      if (stored && stored.plan === planId && stored.billing === billingPeriod) {
        requestIdRef.current += 1;
        setCheckout({ ...stored, step: 'awaiting_payment' });
        return;
      }

      void createCheckout(planId, billingPeriod);
    },
    [plan, billing.qvapayEnabled, createCheckout],
  );

  const closeCheckout = useCallback(() => {
    checkoutOpenRef.current = false;
    setCheckoutOpen(false);
    setNotice(null);
    setCheckout((current) => {
      if (!current) return null;
      // Un pago en curso sigue comprobándose en segundo plano.
      if (current.step === 'awaiting_payment' || current.step === 'creating') return current;
      return null;
    });
  }, []);

  const retryCheckout = useCallback(() => {
    const current = checkoutRef.current;
    if (!current) return;
    setNotice(null);
    if (!billing.qvapayEnabled) {
      setCheckout({ ...current, step: 'unavailable', error: undefined });
      return;
    }
    void createCheckout(current.plan, current.billing);
  }, [billing.qvapayEnabled, createCheckout]);

  const checkCheckoutNow = useCallback(() => {
    void refreshCheckout();
  }, [refreshCheckout]);

  /* ---------------------------------- Demo ---------------------------------- */

  const activateDemoPlan = useCallback(
    (target: PaidPlanId) => {
      if (!billing.demoEnabled || entitlement?.source === 'qvapay') return;

      requestIdRef.current += 1;
      storageRemove(PENDING_CHECKOUT_STORAGE_KEY);
      storageSet(DEMO_PLAN_STORAGE_KEY, target);
      storageRemove(DEMO_PRO_STORAGE_KEY);

      setEntitlement(demoEntitlement(target));
      checkoutOpenRef.current = false;
      setCheckoutOpen(false);
      setCheckout(null);
      showNotice(fmt(t.app.checkout.demoActiveToast, { plan: t.planNames[target] }));
    },
    [billing.demoEnabled, entitlement?.source, fmt, showNotice, t],
  );

  const deactivatePlan = useCallback(() => {
    if (entitlement?.source !== 'demo') return;
    storageRemove(DEMO_PLAN_STORAGE_KEY);
    storageRemove(DEMO_PRO_STORAGE_KEY);
    setEntitlement(null);
    showNotice(t.app.checkout.deactivatedToast);
  }, [entitlement?.source, showNotice, t]);

  const value = useMemo<PlanContextValue>(
    () => ({
      plan,
      limits: PLANS[plan],
      entitlement,
      hydrated,
      billing,
      billingLoaded,
      checkout,
      checkoutOpen,
      openCheckout,
      closeCheckout,
      retryCheckout,
      checkCheckoutNow,
      activateDemoPlan,
      deactivatePlan,
    }),
    [
      plan,
      entitlement,
      hydrated,
      billing,
      billingLoaded,
      checkout,
      checkoutOpen,
      openCheckout,
      closeCheckout,
      retryCheckout,
      checkCheckoutNow,
      activateDemoPlan,
      deactivatePlan,
    ],
  );

  return (
    <PlanContext.Provider value={value}>
      {children}
      <CheckoutModal
        open={checkoutOpen && checkout !== null}
        checkout={checkout}
        billing={billing}
        billingLoaded={billingLoaded}
        hasPaidEntitlement={entitlement?.source === 'qvapay'}
        onClose={closeCheckout}
        onRetry={retryCheckout}
        onCheckNow={checkCheckoutNow}
        onActivateDemo={activateDemoPlan}
      />
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 z-[70] flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 rounded-full bg-ink-950 px-4 py-2.5 text-sm font-medium text-white shadow-lift animate-fade-up"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
          <span className="truncate">{notice.message}</span>
        </div>
      )}
    </PlanContext.Provider>
  );
}

export function usePlan(): PlanContextValue {
  const context = useContext(PlanContext);
  if (!context) throw new Error('usePlan debe usarse dentro de <PlanProvider>.');
  return context;
}
