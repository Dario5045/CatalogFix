import { NextResponse } from 'next/server';
import { getSigningSecretOrNull } from '@/lib/qvapay/server';
import { entitlementFromClaims, verifyEntitlementToken } from '@/lib/qvapay/tokens';
import {
  isSameOriginRequest,
  jsonError,
  NO_STORE_HEADERS,
  readJsonObject,
} from '@/lib/qvapay/http';
import { ENTITLEMENT_RATE_LIMIT, checkRateLimit } from '@/lib/qvapay/rate-limit';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

/**
 * POST /api/qvapay/entitlement
 * Body: { token }
 * Verifica la firma y caducidad del entitlement guardado en el navegador.
 */
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return jsonError(403, 'forbidden_origin');
  }

  const rate = checkRateLimit(request, ENTITLEMENT_RATE_LIMIT);
  if (!rate.allowed) {
    return jsonError(429, 'rate_limited', { 'Retry-After': String(rate.retryAfterSeconds) });
  }

  const parsed = await readJsonObject(request);
  if (!parsed.ok) {
    return jsonError(parsed.status, parsed.error);
  }
  const body = parsed.data;
  if (typeof body.token !== 'string') {
    return jsonError(400, 'invalid_request');
  }

  const secret = await getSigningSecretOrNull();
  if (!secret) {
    return jsonError(503, 'billing_unavailable');
  }

  const claims = await verifyEntitlementToken(body.token, secret);
  if (!claims) {
    return jsonError(401, 'invalid_entitlement');
  }

  return NextResponse.json(
    { entitlement: entitlementFromClaims(claims) },
    { headers: NO_STORE_HEADERS },
  );
}
