import { NextResponse } from 'next/server';
import {
  getBillingConfig,
  getQvapayTransaction,
  getSigningSecretOrNull,
  QvapayApiError,
} from '@/lib/qvapay/server';
import { issueEntitlement, verifyCheckoutToken } from '@/lib/qvapay/tokens';
import {
  isSameOriginRequest,
  jsonError,
  NO_STORE_HEADERS,
  readJsonObject,
} from '@/lib/qvapay/http';
import { STATUS_RATE_LIMIT, checkRateLimit } from '@/lib/qvapay/rate-limit';
import type { CheckoutStatusResult } from '@/lib/qvapay/types';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

/**
 * POST /api/qvapay/checkout/status
 * Body: { checkoutToken }
 * Consulta la transacción real en QvaPay. Solo si QvaPay responde `paid`,
 * comprueba importe e identificador externo y emite un entitlement firmado.
 * Los eventos del navegador nunca se usan como prueba de pago.
 */
export async function POST(request: Request) {
  if (!getBillingConfig().qvapayEnabled) {
    return jsonError(503, 'payments_not_configured');
  }
  if (!isSameOriginRequest(request)) {
    return jsonError(403, 'forbidden_origin');
  }

  const rate = checkRateLimit(request, STATUS_RATE_LIMIT);
  if (!rate.allowed) {
    return jsonError(429, 'rate_limited', { 'Retry-After': String(rate.retryAfterSeconds) });
  }

  const parsed = await readJsonObject(request);
  if (!parsed.ok) {
    return jsonError(parsed.status, parsed.error);
  }
  const body = parsed.data;
  if (typeof body.checkoutToken !== 'string') {
    return jsonError(400, 'invalid_request');
  }

  const secret = await getSigningSecretOrNull();
  if (!secret) {
    return jsonError(503, 'payments_not_configured');
  }

  const claims = await verifyCheckoutToken(body.checkoutToken, secret);
  if (!claims) {
    return jsonError(401, 'invalid_checkout');
  }

  let transaction;
  try {
    transaction = await getQvapayTransaction(claims.tx);
  } catch (error) {
    if (error instanceof QvapayApiError) {
      console.error('[qvapay/status]', error.status, error.code, error.message);
      if (error.status === 404) {
        return jsonError(404, 'transaction_not_found');
      }
      if (error.status === 429) {
        return jsonError(429, 'rate_limited', { 'Retry-After': '30' });
      }
      return jsonError(502, 'qvapay_error');
    }
    console.error('[qvapay/status] Error inesperado', error);
    return jsonError(500, 'internal_error');
  }

  // La transacción consultada debe ser exactamente la que se creó para este
  // checkout, con el mismo importe y el mismo identificador de compra.
  const amountMatches = Math.round(Number(transaction.amount) * 100) === claims.amountCents;
  const remoteMatches = transaction.remote_id === claims.remoteId;
  const uuidMatches = typeof transaction.uuid !== 'string' || transaction.uuid === claims.tx;
  if (!amountMatches || !remoteMatches || !uuidMatches) {
    console.error('[qvapay/status] La transacción no coincide con el checkout', {
      tx: claims.tx,
      expectedCents: claims.amountCents,
      receivedAmount: transaction.amount,
      remoteMatches,
      uuidMatches,
    });
    return jsonError(409, 'verification_failed');
  }

  const status = typeof transaction.status === 'string' ? transaction.status.toLowerCase() : '';

  if (status === 'paid') {
    const issued = await issueEntitlement({
      plan: claims.plan,
      billing: claims.billing,
      purchaseId: claims.remoteId,
      transactionUuid: claims.tx,
      issuedAt: claims.iat,
      secret,
    });
    const result: CheckoutStatusResult = { status: 'paid', ...issued };
    return NextResponse.json(result, { headers: NO_STORE_HEADERS });
  }

  if (status === 'cancelled') {
    const result: CheckoutStatusResult = { status: 'cancelled' };
    return NextResponse.json(result, { headers: NO_STORE_HEADERS });
  }

  if (status === 'pending') {
    const now = Math.floor(Date.now() / 1000);
    const result: CheckoutStatusResult = {
      status: now > claims.invoiceExpiresAt ? 'expired' : 'pending',
    };
    return NextResponse.json(result, { headers: NO_STORE_HEADERS });
  }

  console.warn('[qvapay/status] Estado desconocido de QvaPay:', status);
  const result: CheckoutStatusResult = { status: 'pending' };
  return NextResponse.json(result, { headers: NO_STORE_HEADERS });
}
