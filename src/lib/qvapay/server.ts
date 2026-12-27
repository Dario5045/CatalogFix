/**
 * Cliente de servidor para QvaPay. Las credenciales de la app (app-id y
 * app-secret) solo se leen aquí y nunca se envían al navegador.
 *
 * Documentación oficial:
 * - POST /v2/create_invoice
 * - POST /v2/transactions/:uuid
 */

import { planPrice } from '@/lib/plans';
import type { BillingPeriod, PaidPlanId } from '@/lib/plans';
import { INVOICE_TTL_SECONDS } from './tokens';
import type { BillingConfig } from './types';

const DEFAULT_API_BASE = 'https://api.qvapay.com';
const QVAPAY_TIMEOUT_MS = 15_000;

export class QvapayApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'QvapayApiError';
    this.status = status;
    this.code = code;
  }
}

interface QvapayCredentials {
  appId: string;
  appSecret: string;
}

export interface QvapayTransaction {
  uuid?: string;
  amount?: number | string;
  remote_id?: string | null;
  status?: string;
  description?: string;
  created_at?: string;
  updated_at?: string;
}

interface CreateInvoiceResponse {
  transaction_uuid?: string;
  url?: string | null;
  expire_at?: string | null;
  amount?: number | string;
  remote_id?: string;
}

interface TransactionDetailResponse {
  transaction?: QvapayTransaction;
}

function envValue(name: string): string | undefined {
  const value = process.env[name];
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function getCredentials(): QvapayCredentials | null {
  const appId = envValue('QVAPAY_APP_ID');
  const appSecret = envValue('QVAPAY_APP_SECRET');
  if (!appId || !appSecret) return null;
  return { appId, appSecret };
}

function getApiBase(): string {
  return (envValue('QVAPAY_API_BASE_URL') ?? DEFAULT_API_BASE).replace(/\/+$/, '');
}

/**
 * Configuración pública de pagos.
 * - QvaPay se activa con QVAPAY_APP_ID + QVAPAY_APP_SECRET.
 * - El modo demo solo se permite si QvaPay no está configurado, salvo que se
 *   fuerce explícitamente con CATALOGFIX_DEMO_MODE=1 (útil en desarrollo).
 */
export function getBillingConfig(): BillingConfig {
  const qvapayEnabled = getCredentials() !== null;
  const flag = envValue('CATALOGFIX_DEMO_MODE')?.toLowerCase();
  let demoEnabled: boolean;
  if (flag === '1' || flag === 'true' || flag === 'on') demoEnabled = true;
  else if (flag === '0' || flag === 'false' || flag === 'off') demoEnabled = false;
  else demoEnabled = !qvapayEnabled;
  return { qvapayEnabled, demoEnabled };
}

/**
 * Secreto para firmar tokens de checkout y entitlements.
 * Se recomienda ENTITLEMENT_SECRET (estable y separado de QvaPay). Si no está,
 * se deriva de QVAPAY_APP_SECRET con SHA-256: rotar ese secreto invalidaría
 * las licencias.
 *
 * Usa Web Crypto (crypto.subtle) para funcionar también en el Edge Runtime.
 */
export async function getSigningSecretOrNull(): Promise<string | null> {
  const configured = envValue('ENTITLEMENT_SECRET');
  if (configured) return configured;
  const credentials = getCredentials();
  if (!credentials) return null;
  const data = new TextEncoder().encode(`catalogfix:entitlement-key:v1:${credentials.appSecret}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function asHttpsUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.length === 0) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    return url.toString();
  } catch {
    return null;
  }
}

async function qvapayRequest<T>(path: string, init: { method: 'POST'; body?: string }): Promise<T> {
  const credentials = getCredentials();
  if (!credentials) throw new QvapayApiError(503, 'NOT_CONFIGURED', 'QvaPay no está configurado.');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), QVAPAY_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(`${getApiBase()}${path}`, {
      method: init.method,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'app-id': credentials.appId,
        'app-secret': credentials.appSecret,
      },
      body: init.body,
      cache: 'no-store',
      signal: controller.signal,
    });
  } catch (error) {
    const aborted = error instanceof Error && error.name === 'AbortError';
    throw new QvapayApiError(0, aborted ? 'TIMEOUT' : 'NETWORK_ERROR', 'No se pudo contactar con QvaPay.');
  } finally {
    clearTimeout(timer);
  }

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const body = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
    const code = typeof body.code === 'string' ? body.code : 'QVAPAY_ERROR';
    const message =
      (typeof body.error === 'string' && body.error) ||
      (typeof body.message === 'string' && body.message) ||
      `QvaPay respondió con estado ${response.status}.`;
    throw new QvapayApiError(response.status, code, message);
  }

  if (!data || typeof data !== 'object') {
    throw new QvapayApiError(502, 'INVALID_RESPONSE', 'Respuesta inválida de QvaPay.');
  }
  return data as T;
}

function billingLabel(billing: BillingPeriod): string {
  return billing === 'monthly' ? 'mensual (30 días)' : 'anual (365 días)';
}

function planLabel(plan: PaidPlanId): string {
  return plan === 'pro' ? 'Pro' : 'Business';
}

/**
 * Crea una factura en QvaPay por el importe del plan. El importe y el plan
 * provienen siempre del catálogo del servidor, nunca del cliente.
 */
export async function createQvapayInvoice(input: {
  plan: PaidPlanId;
  billing: BillingPeriod;
  purchaseId: string;
  amount: number;
  nowMs?: number;
}): Promise<{ transactionUuid: string; payUrl: string | null; expiresAt: string }> {
  const nowMs = input.nowMs ?? Date.now();
  const requestedExpiry = new Date(nowMs + INVOICE_TTL_SECONDS * 1000).toISOString();
  const label = planLabel(input.plan);

  const data = await qvapayRequest<CreateInvoiceResponse>('/v2/create_invoice', {
    method: 'POST',
    body: JSON.stringify({
      amount: input.amount,
      description: `CatalogFix ${label} — plan ${billingLabel(input.billing)}`,
      remote_id: input.purchaseId,
      products: [{ name: `CatalogFix ${label}`, price: input.amount, quantity: 1 }],
      expire_at: requestedExpiry,
    }),
  });

  if (typeof data.transaction_uuid !== 'string' || data.transaction_uuid.length === 0) {
    throw new QvapayApiError(502, 'INVALID_RESPONSE', 'QvaPay no devolvió el identificador de la transacción.');
  }

  // Si QvaPay devuelve una fecha de expiración válida y futura, se respeta;
  // si no, se usa la solicitada para poder caducar la factura en el cliente.
  let expiresAt = requestedExpiry;
  if (typeof data.expire_at === 'string') {
    const parsed = Date.parse(data.expire_at);
    if (Number.isFinite(parsed) && parsed > nowMs) expiresAt = new Date(parsed).toISOString();
  }

  return {
    transactionUuid: data.transaction_uuid,
    payUrl: asHttpsUrl(data.url),
    expiresAt,
  };
}

/** Consulta el estado real de una transacción (fuente de verdad del pago). */
export async function getQvapayTransaction(transactionUuid: string): Promise<QvapayTransaction> {
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(transactionUuid)) {
    throw new QvapayApiError(400, 'INVALID_UUID', 'Identificador de transacción inválido.');
  }
  const data = await qvapayRequest<TransactionDetailResponse>(
    `/v2/transactions/${encodeURIComponent(transactionUuid)}`,
    { method: 'POST' },
  );
  const transaction = data.transaction;
  if (!transaction || typeof transaction !== 'object') {
    throw new QvapayApiError(502, 'INVALID_RESPONSE', 'QvaPay no devolvió la transacción.');
  }
  return transaction;
}

/** Identificador externo único para una compra. */
export function createPurchaseId(): string {
  return `cfx_${crypto.randomUUID()}`;
}

/** Precio de catálogo para el plan y periodo; lanza si no es vendible. */
export function getPlanAmount(plan: PaidPlanId, billing: BillingPeriod): number {
  const amount = planPrice(plan, billing);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error(`Plan no vendible: ${plan}/${billing}`);
  }
  return amount;
}
