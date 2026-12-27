/**
 * Tokens firmados (HMAC-SHA256) para el flujo de pago. Solo se importan desde
 * route handlers y utilidades de servidor: el secreto nunca llega al navegador.
 *
 * Usa la Web Crypto API (crypto.subtle) en lugar de `node:crypto` para poder
 * ejecutarse tanto en Node.js como en el Edge Runtime / Cloudflare.
 */

import { BILLING_DAYS } from '@/lib/plans';
import type { BillingPeriod, PaidPlanId } from '@/lib/plans';
import type { Entitlement } from './types';

/** La factura de QvaPay es pagadera durante 30 minutos. */
export const INVOICE_TTL_SECONDS = 30 * 60;
/** La sesión de checkout permite consultar el estado durante 7 días. */
export const CHECKOUT_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60;

export interface CheckoutClaims {
  typ: 'checkout';
  tx: string;
  plan: PaidPlanId;
  billing: BillingPeriod;
  amountCents: number;
  remoteId: string;
  iat: number;
  exp: number;
  invoiceExpiresAt: number;
}

export interface EntitlementClaims {
  typ: 'entitlement';
  plan: PaidPlanId;
  billing: BillingPeriod;
  purchaseId: string;
  transactionUuid: string;
  iat: number;
  exp: number;
}

function isPaidPlan(value: unknown): value is PaidPlanId {
  return value === 'pro' || value === 'business';
}

function isBillingPeriod(value: unknown): value is BillingPeriod {
  return value === 'monthly' || value === 'yearly';
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/* ------------------------- Codificación base64url ------------------------- */

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function utf8ToBase64Url(text: string): string {
  return bytesToBase64Url(new TextEncoder().encode(text));
}

function base64UrlToUtf8(input: string): string | null {
  try {
    if (!/^[A-Za-z0-9_-]+$/.test(input)) return null;
    const base64 = input.replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

/* ------------------------------- HMAC-SHA256 ------------------------------- */

async function hmacSign(data: string, secret: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(data));
  return bytesToBase64Url(new Uint8Array(signature));
}

/** Comparación en tiempo constante (evita filtrar la firma esperada). */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function signToken(payload: object, secret: string): Promise<string> {
  const body = utf8ToBase64Url(JSON.stringify(payload));
  return `${body}.${await hmacSign(body, secret)}`;
}

/** Devuelve el payload si la firma es válida y el token no ha caducado. */
export async function verifyToken<T extends { exp: number }>(
  token: unknown,
  secret: string,
): Promise<T | null> {
  if (typeof token !== 'string' || token.length < 10 || token.length > 4096) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, provided] = parts;
  if (!body || !provided) return null;

  const expected = await hmacSign(body, secret);
  if (!safeEqual(provided, expected)) return null;

  const json = base64UrlToUtf8(body);
  if (!json) return null;
  try {
    const parsed = JSON.parse(json) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const payload = parsed as T;
    if (!isFiniteNumber(payload.exp) || payload.exp <= Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function createCheckoutToken(
  input: Omit<CheckoutClaims, 'typ'>,
  secret: string,
): Promise<string> {
  const payload: CheckoutClaims = { typ: 'checkout', ...input };
  return signToken(payload, secret);
}

export async function verifyCheckoutToken(
  token: unknown,
  secret: string,
): Promise<CheckoutClaims | null> {
  const payload = await verifyToken<CheckoutClaims>(token, secret);
  if (!payload || payload.typ !== 'checkout') return null;
  if (typeof payload.tx !== 'string' || payload.tx.length < 8 || payload.tx.length > 64) return null;
  if (typeof payload.remoteId !== 'string' || payload.remoteId.length < 1 || payload.remoteId.length > 255) {
    return null;
  }
  if (!isPaidPlan(payload.plan) || !isBillingPeriod(payload.billing)) return null;
  if (!Number.isInteger(payload.amountCents) || payload.amountCents <= 0) return null;
  if (!isFiniteNumber(payload.iat) || !isFiniteNumber(payload.invoiceExpiresAt)) return null;
  return payload;
}

/**
 * Emite el entitlement. La caducidad se calcula desde `issuedAt` (el instante
 * en que se creó la factura), no desde cada verificación: así una misma compra
 * no puede renovarse indefinidamente reutilizando su token de checkout.
 */
export async function issueEntitlement(input: {
  plan: PaidPlanId;
  billing: BillingPeriod;
  purchaseId: string;
  transactionUuid: string;
  issuedAt: number;
  secret: string;
}): Promise<{ entitlementToken: string; entitlement: Entitlement }> {
  const exp = input.issuedAt + BILLING_DAYS[input.billing] * 24 * 60 * 60;
  const claims: EntitlementClaims = {
    typ: 'entitlement',
    plan: input.plan,
    billing: input.billing,
    purchaseId: input.purchaseId,
    transactionUuid: input.transactionUuid,
    iat: input.issuedAt,
    exp,
  };
  return {
    entitlementToken: await signToken(claims, input.secret),
    entitlement: {
      plan: input.plan,
      billing: input.billing,
      expiresAt: new Date(exp * 1000).toISOString(),
      purchaseId: input.purchaseId,
      transactionUuid: input.transactionUuid,
    },
  };
}

export async function verifyEntitlementToken(
  token: unknown,
  secret: string,
): Promise<EntitlementClaims | null> {
  const payload = await verifyToken<EntitlementClaims>(token, secret);
  if (!payload || payload.typ !== 'entitlement') return null;
  if (!isPaidPlan(payload.plan) || !isBillingPeriod(payload.billing)) return null;
  if (typeof payload.purchaseId !== 'string' || payload.purchaseId.length < 1) return null;
  if (typeof payload.transactionUuid !== 'string' || payload.transactionUuid.length < 1) return null;
  if (!isFiniteNumber(payload.iat)) return null;
  return payload;
}

export function entitlementFromClaims(claims: EntitlementClaims): Entitlement {
  return {
    plan: claims.plan,
    billing: claims.billing,
    expiresAt: new Date(claims.exp * 1000).toISOString(),
    purchaseId: claims.purchaseId,
    transactionUuid: claims.transactionUuid,
  };
}
