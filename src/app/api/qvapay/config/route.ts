import { NextResponse } from 'next/server';
import { getBillingConfig } from '@/lib/qvapay/server';
import { NO_STORE_HEADERS } from '@/lib/qvapay/http';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

/** GET /api/qvapay/config — indica al cliente si QvaPay y el modo demo están activos. */
export function GET() {
  return NextResponse.json(getBillingConfig(), { headers: NO_STORE_HEADERS });
}
