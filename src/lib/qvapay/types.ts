import type { BillingPeriod, PaidPlanId } from '@/lib/plans';

/** Estado de la integración de pagos que el servidor expone al cliente. */
export interface BillingConfig {
  qvapayEnabled: boolean;
  /** Solo debe ser true cuando no hay QvaPay configurado (o se fuerza en desarrollo). */
  demoEnabled: boolean;
}

/** Derecho de uso emitido por el servidor tras verificar un pago en QvaPay. */
export interface Entitlement {
  plan: PaidPlanId;
  billing: BillingPeriod;
  expiresAt: string;
  purchaseId: string;
  transactionUuid: string;
}

/** Plan activo en el cliente: comprado con QvaPay o activado en modo demo. */
export interface ActiveEntitlement {
  plan: PaidPlanId;
  billing: BillingPeriod | null;
  /** Fecha ISO de caducidad; null en modo demo. */
  expiresAt: string | null;
  purchaseId?: string;
  transactionUuid?: string;
  source: 'qvapay' | 'demo';
}

/** Respuesta de POST /api/qvapay/checkout. */
export interface CheckoutSession {
  transactionUuid: string;
  payUrl: string | null;
  checkoutToken: string;
  amount: number;
  plan: PaidPlanId;
  billing: BillingPeriod;
  expiresAt: string;
}

/** Respuesta de POST /api/qvapay/checkout/status. */
export interface CheckoutStatusResult {
  status: 'pending' | 'paid' | 'cancelled' | 'expired';
  entitlementToken?: string;
  entitlement?: Entitlement;
}

export type CheckoutStep =
  | 'creating'
  | 'awaiting_payment'
  | 'paid'
  | 'cancelled'
  | 'expired'
  | 'error'
  | 'unavailable';

export interface CheckoutState {
  plan: PaidPlanId;
  billing: BillingPeriod;
  step: CheckoutStep;
  checkoutToken?: string;
  payUrl?: string | null;
  amount?: number;
  /** Caducidad de la factura de QvaPay (ISO). */
  expiresAt?: string | null;
  entitlement?: ActiveEntitlement;
  error?: 'rate_limited' | 'error';
}
