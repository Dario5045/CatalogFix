import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * Cabeceras de seguridad para todas las respuestas HTML y de API.
 *
 * - CSP sin scripts de terceros: React necesita scripts inline de hidratación,
 *   por eso `script-src` incluye 'unsafe-inline' (no se usa `eval`).
 * - `frame-ancestors 'none'` + X-Frame-Options evitan clickjacking (por ejemplo,
 *   un botón falso de «Pagar» dentro de otra web).
 * - `connect-src 'self'`: la página solo puede hablar con su propio backend.
 */
export const SECURITY_HEADERS: Record<string, string> = {
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join('; '),
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'X-DNS-Prefetch-Control': 'off',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
};

export function middleware(_request: NextRequest) {
  const response = NextResponse.next();
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    response.headers.set(name, value);
  }
  return response;
}

export const config = {
  // Todo salvo los recursos estáticos compilados de Next.js.
  matcher: ['/((?!_next/static|_next/image).*)'],
};
