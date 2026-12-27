import { NextResponse } from 'next/server';
import { getSigningSecretOrNull } from '@/lib/qvapay/server';
import { entitlementFromClaims, verifyEntitlementToken } from '@/lib/qvapay/tokens';
import { NO_STORE_HEADERS, readJsonObject } from '@/lib/qvapay/http';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

/**
 * POST /api/qvapay/entitlement
 * Body: { token }
 * Verifica la firma y caducidad del entitlement guardado en el navegador.
 */
export async function POST(request: Request) {
  const body = await readJsonObject(request);
  if (!body || typeof body.token !== 'string') {
    return NextResponse.json({ error: 'invalid_request' }, { status: 400, headers: NO_STORE_HEADERS });
  }

  const secret = await getSigningSecretOrNull();
  if (!secret) {
    return NextResponse.json({ error: 'billing_unavailable' }, { status: 503, headers: NO_STORE_HEADERS });
  }

  const claims = await verifyEntitlementToken(body.token, secret);
  if (!claims) {
    return NextResponse.json({ error: 'invalid_entitlement' }, { status: 401, headers: NO_STORE_HEADERS });
  }

  return NextResponse.json(
    { entitlement: entitlementFromClaims(claims) },
    { headers: NO_STORE_HEADERS },
  );
}
