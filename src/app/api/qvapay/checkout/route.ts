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
import { NO_STORE_HEADERS, readJsonObject } from '@/lib/qvapay/http';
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
 * para consultar el estado. El importe se calcula siempre en el servidor.
 */
export async function POST(request: Request) {
  if (!getBillingConfig().qvapayEnabled) {
    return NextResponse.json({ error: 'payments_not_configured' }, { status: 503, headers: NO_STORE_HEADERS });
  }

  const body = await readJsonObject(request);
  if (!body || !isPaidPlan(body.plan) || !isBillingPeriod(body.billing)) {
    return NextResponse.json({ error: 'invalid_request' }, { status: 400, headers: NO_STORE_HEADERS });
  }

  const secret = await getSigningSecretOrNull();
  if (!secret) {
    return NextResponse.json({ error: 'payments_not_configured' }, { status: 503, headers: NO_STORE_HEADERS });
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
        return NextResponse.json({ error: 'rate_limited' }, { status: 429, headers: NO_STORE_HEADERS });
      }
      return NextResponse.json({ error: 'qvapay_error' }, { status: 502, headers: NO_STORE_HEADERS });
    }
    console.error('[qvapay/checkout] Error inesperado', error);
    return NextResponse.json({ error: 'internal_error' }, { status: 500, headers: NO_STORE_HEADERS });
  }
}
