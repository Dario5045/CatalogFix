export type PlanId = 'free' | 'pro' | 'business';
export type PaidPlanId = Exclude<PlanId, 'free'>;
export type BillingPeriod = 'monthly' | 'yearly';

export interface PlanLimits {
  id: PlanId;
  /** Máximo de productos (filas de datos) por archivo. */
  maxRows: number;
  /** Desbloquea correcciones avanzadas (duplicados, precio anterior, inventario vacío). */
  advancedFixes: boolean;
  /** Desbloquea la exportación a Excel (.xlsx). */
  xlsxExport: boolean;
  priceMonthly: number;
  priceYearly: number;
}

export const PLANS: Record<PlanId, PlanLimits> = {
  free: {
    id: 'free',
    maxRows: 50,
    advancedFixes: false,
    xlsxExport: false,
    priceMonthly: 0,
    priceYearly: 0,
  },
  pro: {
    id: 'pro',
    maxRows: 5000,
    advancedFixes: true,
    xlsxExport: true,
    priceMonthly: 9,
    priceYearly: 86,
  },
  business: {
    id: 'business',
    maxRows: 25000,
    advancedFixes: true,
    xlsxExport: true,
    priceMonthly: 29,
    priceYearly: 278,
  },
};

/** Límite físico razonable para el procesamiento en el navegador. */
export const MAX_ROWS_ANY_PLAN = PLANS.business.maxRows;

export const PLAN_ORDER: PlanId[] = ['free', 'pro', 'business'];

/** Los planes de pago son prepago: 30 días (mensual) o 365 días (anual). */
export const BILLING_DAYS: Record<BillingPeriod, number> = {
  monthly: 30,
  yearly: 365,
};

/** Precio en USD de un plan de pago según el periodo de facturación. */
export function planPrice(plan: PaidPlanId, billing: BillingPeriod): number {
  return billing === 'monthly' ? PLANS[plan].priceMonthly : PLANS[plan].priceYearly;
}

/**
 * Claves de localStorage:
 * - `catalogfix:entitlement`: token firmado por el servidor tras verificar el pago.
 * - `catalogfix:qvapay-pending`: checkout de QvaPay a la espera de confirmación.
 * - `catalogfix:demo-plan`: plan activado en modo demo (solo si no hay QvaPay).
 * - `catalogfix:demo-pro`: clave heredada de la demo anterior; se migra al leerla.
 */
export const ENTITLEMENT_STORAGE_KEY = 'catalogfix:entitlement';
export const PENDING_CHECKOUT_STORAGE_KEY = 'catalogfix:qvapay-pending';
export const DEMO_PLAN_STORAGE_KEY = 'catalogfix:demo-plan';
export const DEMO_PRO_STORAGE_KEY = 'catalogfix:demo-pro';
