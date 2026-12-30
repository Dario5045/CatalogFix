import { NextResponse } from 'next/server';
import { NO_STORE_HEADERS } from '@/lib/qvapay/http';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

/**
 * Callback (webhook) de QvaPay.
 *
 * QvaPay exige una URL de callback al crear la app, pero CatalogFix NO usa
 * webhooks para activar planes: la única prueba de pago es la consulta de la
 * transacción real a QvaPay desde POST /api/qvapay/checkout/status. Este
 * endpoint solo confirma la recepción (sin procesar el cuerpo) para que
 * QvaPay no reintente la notificación.
 */
export async function POST() {
  return new NextResponse(null, { status: 204, headers: NO_STORE_HEADERS });
}

export function GET() {
  return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
}
