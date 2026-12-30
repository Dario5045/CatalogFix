import { NextResponse } from 'next/server';
import {
  createPurchaseId,
  createQvapayInvoice,
  getBillingConfig,
  getPlanAmount,
  getSigningSecretOrNull,
  QvapayApiError,
} from '@/lib/qvapay/server';
import { CHECKOUT_TOKEN_TTL_SECONDS, createCheckoutToken } from '@/lib/qvapay/tokens';
import {
  isSameOriginRequest,
  jsonError,
  NO_STORE_HEADERS,
  readJsonObject,
} from '@/lib/qvapay/http';
import { CHECKOUT_RATE_LIMIT, checkRateLimit } from '@/lib/qvapay/rate-limit';
import type { BillingPeriod, PaidPlanId } from '@/lib/plans';
import type { CheckoutSession } from '@/lib/qvapay/types';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

function isPaidPlan(value: unknown): value is PaidPlanId {
  return value === 'pro' || value === 'business';
}

function isBillingPeriod(value: unknown): value is BillingPeriod {
  return value === 'monthly' || value === 'yearly';
}

/**
 * POST /api/qvapay/checkout
 * Body: { plan: 'pro' | 'business', billing: 'monthly' | 'yearly' }
 * Crea una factura en QvaPay y devuelve su URL de pago más un token firmado
 * para consultar el estado. El importe se calcula siempre en el servidor a
 * partir de `src/lib/plans.ts`: cualquier `amount`, `price` o `remote_id` que
 * envíe el cliente se ignora.
 */
export async function POST(request: Request) {
  if (!getBillingConfig().qvapayEnabled) {
    return jsonError(503, 'payments_not_configured');
  }
  if (!isSameOriginRequest(request)) {
    return jsonError(403, 'forbidden_origin');
  }

  const rate = checkRateLimit(request, CHECKOUT_RATE_LIMIT);
  if (!rate.allowed) {
    return jsonError(429, 'rate_limited', { 'Retry-After': String(rate.retryAfterSeconds) });
  }

  const parsed = await readJsonObject(request);
  if (!parsed.ok) {
    return jsonError(parsed.status, parsed.error);
  }
  const body = parsed.data;
  if (!isPaidPlan(body.plan) || !isBillingPeriod(body.billing)) {
    return jsonError(400, 'invalid_request');
  }

  const secret = await getSigningSecretOrNull();
  if (!secret) {
    return jsonError(503, 'payments_not_configured');
  }

  const amount = getPlanAmount(body.plan, body.billing);
  const purchaseId = createPurchaseId();

  try {
    const invoice = await createQvapayInvoice({
      plan: body.plan,
      billing: body.billing,
      purchaseId,
      amount,
    });

    const iat = Math.floor(Date.now() / 1000);
    const invoiceExpiresAt = Math.floor(Date.parse(invoice.expiresAt) / 1000);
    const checkoutToken = await createCheckoutToken(
      {
        tx: invoice.transactionUuid,
        plan: body.plan,
        billing: body.billing,
        amountCents: Math.round(amount * 100),
        remoteId: purchaseId,
        iat,
        exp: iat + CHECKOUT_TOKEN_TTL_SECONDS,
        invoiceExpiresAt: Number.isFinite(invoiceExpiresAt) ? invoiceExpiresAt : iat + 30 * 60,
      },
      secret,
    );

    const session: CheckoutSession = {
      transactionUuid: invoice.transactionUuid,
      payUrl: invoice.payUrl,
      checkoutToken,
      amount,
      plan: body.plan,
      billing: body.billing,
      expiresAt: invoice.expiresAt,
    };
    return NextResponse.json(session, { status: 201, headers: NO_STORE_HEADERS });
  } catch (error) {
    if (error instanceof QvapayApiError) {
      console.error('[qvapay/checkout]', error.status, error.code, error.message);
      if (error.status === 429) {
        return jsonError(429, 'rate_limited', { 'Retry-After': '30' });
      }
      return jsonError(502, 'qvapay_error');
    }
    console.error('[qvapay/checkout] Error inesperado', error);
    return jsonError(500, 'internal_error');
  }
}
