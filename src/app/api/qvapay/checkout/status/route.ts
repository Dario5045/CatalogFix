import { NextResponse } from 'next/server';
import {
  getBillingConfig,
  getQvapayTransaction,
  getSigningSecretOrNull,
  QvapayApiError,
} from '@/lib/qvapay/server';
import { issueEntitlement, verifyCheckoutToken } from '@/lib/qvapay/tokens';
import { NO_STORE_HEADERS, readJsonObject } from '@/lib/qvapay/http';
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
    return NextResponse.json({ error: 'payments_not_configured' }, { status: 503, headers: NO_STORE_HEADERS });
  }

  const body = await readJsonObject(request);
  if (!body || typeof body.checkoutToken !== 'string') {
    return NextResponse.json({ error: 'invalid_request' }, { status: 400, headers: NO_STORE_HEADERS });
  }

  const secret = await getSigningSecretOrNull();
  if (!secret) {
    return NextResponse.json({ error: 'payments_not_configured' }, { status: 503, headers: NO_STORE_HEADERS });
  }

  const claims = await verifyCheckoutToken(body.checkoutToken, secret);
  if (!claims) {
    return NextResponse.json({ error: 'invalid_checkout' }, { status: 401, headers: NO_STORE_HEADERS });
  }

  let transaction;
  try {
    transaction = await getQvapayTransaction(claims.tx);
  } catch (error) {
    if (error instanceof QvapayApiError) {
      console.error('[qvapay/status]', error.status, error.code, error.message);
      if (error.status === 404) {
        return NextResponse.json({ error: 'transaction_not_found' }, { status: 404, headers: NO_STORE_HEADERS });
      }
      if (error.status === 429) {
        return NextResponse.json({ error: 'rate_limited' }, { status: 429, headers: NO_STORE_HEADERS });
      }
      return NextResponse.json({ error: 'qvapay_error' }, { status: 502, headers: NO_STORE_HEADERS });
    }
    console.error('[qvapay/status] Error inesperado', error);
    return NextResponse.json({ error: 'internal_error' }, { status: 500, headers: NO_STORE_HEADERS });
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
    return NextResponse.json({ error: 'verification_failed' }, { status: 409, headers: NO_STORE_HEADERS });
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
    const result: CheckoutStatusResult = { status: now > claims.invoiceExpiresAt ? 'expired' : 'pending' };
    return NextResponse.json(result, { headers: NO_STORE_HEADERS });
  }

  console.warn('[qvapay/status] Estado desconocido de QvaPay:', status);
  const result: CheckoutStatusResult = { status: 'pending' };
  return NextResponse.json(result, { headers: NO_STORE_HEADERS });
}
